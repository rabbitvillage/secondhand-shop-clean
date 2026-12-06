import { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  MedusaError,
  ProductStatus,
} from "@medusajs/framework/utils";
import {
  createInventoryLevelsWorkflow,
  createProductsWorkflow,
  deleteProductsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows";
import { productUploadFields } from "./schema";
import { resolveCategoryIdForType, type CategoryRecord } from "./category-sync";
import { ProductSubmission, PublishedProductResult } from "./types";

type ProductGraph = {
  id: string;
  handle: string;
  status?: string;
  variants?: Array<{
    inventory_items?: Array<{ inventory_item_id?: string }>;
  }>;
};

const selectNamedOrFirst = <T extends { name?: string }>(
  records: T[],
  configuredName?: string,
) =>
  (configuredName
    ? records.find((record) => record.name === configuredName)
    : undefined) || records[0];

const getLegacyMetadata = (submission: ProductSubmission) => {
  const legacyKeys = new Set([
    "brand",
    "condition",
    "measurements",
    "color",
    "flaws",
    "source_note",
    "size",
    "ship_from",
    "parcel_weight_g",
    "parcel_dimensions_cm",
    "shipping_restrictions",
  ]);
  const metadata: Record<string, unknown> = {};

  for (const attribute of submission.attributes) {
    if (legacyKeys.has(attribute.fieldId)) {
      metadata[attribute.fieldId] = attribute.values.length
        ? attribute.values
        : attribute.value;
    }
  }

  return metadata;
};

const getDynamicAttributes = (submission: ProductSubmission) => {
  const fieldMap = new Map(productUploadFields.map((field) => [field.id, field]));

  return submission.attributes.map((attribute) => {
    const field = fieldMap.get(attribute.fieldId)!;
    return {
      id: attribute.fieldId,
      label_zh_hant: field.label.zhHant,
      label_zh_hans: field.label.zhHans,
      value: attribute.value,
      values: attribute.values,
    };
  });
};

export const publishSubmittedProduct = async (
  container: MedusaContainer,
  submission: ProductSubmission,
): Promise<PublishedProductResult> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const handle = `upload-${submission.submissionId}`;

  const { data: matchingProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "status"],
    filters: { handle },
  });
  const existing = matchingProducts[0] as ProductGraph | undefined;

  if (existing?.status === ProductStatus.PUBLISHED) {
    return { id: existing.id, handle: existing.handle, duplicate: true };
  }

  if (existing) {
    await deleteProductsWorkflow(container).run({
      input: { ids: [existing.id] },
    });
  }

  const [
    shippingProfilesResult,
    salesChannelsResult,
    stockLocationsResult,
    productCategoriesResult,
  ] = await Promise.all([
    query.graph({
      entity: "shipping_profile",
      fields: ["id", "name"],
    }),
    query.graph({
      entity: "sales_channel",
      fields: ["id", "name"],
    }),
    query.graph({
      entity: "stock_location",
      fields: ["id", "name"],
    }),
    query.graph({
      entity: "product_category",
      fields: ["id", "name"],
    }),
  ]);

  const shippingProfile = selectNamedOrFirst(
    shippingProfilesResult.data,
    process.env.PRODUCT_UPLOAD_SHIPPING_PROFILE_NAME,
  );
  const salesChannel = selectNamedOrFirst(
    salesChannelsResult.data,
    process.env.PRODUCT_UPLOAD_SALES_CHANNEL_NAME || "Default Sales Channel",
  );
  const stockLocation = selectNamedOrFirst(
    stockLocationsResult.data,
    process.env.PRODUCT_UPLOAD_STOCK_LOCATION_NAME || "Local Clothing Stock",
  );

  if (!shippingProfile || !salesChannel || !stockLocation) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "商品上架所需的出貨、銷售通路或庫存地點尚未完成設定。",
    );
  }

  const localized =
    submission.locale === "zh-Hans"
      ? { option: "件数", single: "单件", variant: "单件库存" }
      : { option: "件數", single: "單件", variant: "單件庫存" };
  const material = submission.attributes.find(
    (attribute) => attribute.fieldId === "material",
  )?.value;
  // 商品類型（自由文字）→ 衣物分類自動同步：完全命中掛該分類，否則掛「其他」。
  const typeValue = submission.attributes.find(
    (attribute) => attribute.fieldId === "type",
  )?.value;
  const categoryResolution = resolveCategoryIdForType({
    typeValue,
    categories: productCategoriesResult.data as CategoryRecord[],
  });
  if (categoryResolution.matched === "none") {
    logger.warn(
      `商品類型「${typeValue || ""}」找不到對應分類，也沒有「其他」分類可掛；本次上架不掛分類。`,
    );
  }
  const coverImage = submission.images.find((image) => image.cover);
  const metadata = {
    ...getLegacyMetadata(submission),
    product_upload_submission_id: submission.submissionId,
    product_upload_contract_version: submission.contractVersion,
    product_upload_field_schema_version: submission.fieldSchemaVersion,
    product_upload_locale: submission.locale,
    product_upload_submitted_at_ms: submission.submittedAtMs,
    product_attributes: getDynamicAttributes(submission),
  };
  const sku = `UP-${submission.submissionId
    .replace(/-/g, "")
    .slice(0, 12)
    .toUpperCase()}`;
  let createdProductId: string | undefined;

  try {
    await createProductsWorkflow(container).run({
      input: {
        products: [
          {
            title: submission.title,
            handle,
            description: submission.description,
            external_id: submission.submissionId,
            material,
            status: ProductStatus.DRAFT,
            shipping_profile_id: shippingProfile.id,
            metadata,
            thumbnail: coverImage?.url,
            images: submission.images.map((image) => ({ url: image.url })),
            options: [
              {
                title: localized.option,
                values: [localized.single],
              },
            ],
            variants: [
              {
                title: localized.variant,
                sku,
                manage_inventory: true,
                allow_backorder: false,
                options: { [localized.option]: localized.single },
                prices: [
                  {
                    amount: Number(submission.price.amount),
                    currency_code: submission.price.currencyCode,
                  },
                ],
              },
            ],
            sales_channels: [{ id: salesChannel.id }],
            ...(categoryResolution.categoryId
              ? { category_ids: [categoryResolution.categoryId] }
              : {}),
          },
        ],
      },
    });

    const { data: createdProducts } = await query.graph({
      entity: "product",
      fields: [
        "id",
        "handle",
        "variants.id",
        "variants.inventory_items.inventory_item_id",
      ],
      filters: { handle },
    });
    const created = createdProducts[0] as ProductGraph | undefined;
    createdProductId = created?.id;
    const inventoryItemId = created?.variants?.[0]?.inventory_items?.[0]
      ?.inventory_item_id;

    if (!createdProductId || !inventoryItemId) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "商品已建立但無法取得單件庫存資料。",
      );
    }

    await createInventoryLevelsWorkflow(container).run({
      input: {
        inventory_levels: [
          {
            inventory_item_id: inventoryItemId,
            location_id: stockLocation.id,
            stocked_quantity: 1,
          },
        ],
      },
    });

    await updateProductsWorkflow(container).run({
      input: {
        products: [
          {
            id: createdProductId,
            status: ProductStatus.PUBLISHED,
          },
        ],
      },
    });

    return { id: createdProductId, handle, duplicate: false };
  } catch (error) {
    if (createdProductId) {
      try {
        await deleteProductsWorkflow(container).run({
          input: { ids: [createdProductId] },
        });
      } catch (cleanupError) {
        logger.error(
          `商品上架失敗，且草稿清理失敗：${
            cleanupError instanceof Error ? cleanupError.message : "未知錯誤"
          }`,
        );
      }
    }
    throw error;
  }
};
