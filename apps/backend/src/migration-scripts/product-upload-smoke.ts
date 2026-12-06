import { randomUUID } from "node:crypto";
import { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  MedusaError,
  ProductStatus,
} from "@medusajs/framework/utils";
import { deleteProductsWorkflow } from "@medusajs/medusa/core-flows";
import { publishSubmittedProduct } from "../product-upload/publish";
import { getProductUploadSchema } from "../product-upload/schema";

export default async function productUploadSmoke({
  container,
}: {
  container: MedusaContainer;
}) {
  if (process.env.CONFIRM_PRODUCT_UPLOAD_SMOKE !== "yes") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "必須明確設定 CONFIRM_PRODUCT_UPLOAD_SMOKE=yes 才能執行商品上架冒煙測試。",
    );
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const schema = getProductUploadSchema();
  const expectedCoverUrl =
    "http://localhost:8000/images/test-products/02-olive-field-jacket.jpg";
  let productId: string | undefined;

  try {
    const result = await publishSubmittedProduct(container, {
      contractVersion: schema.contractVersion,
      fieldSchemaVersion: schema.fieldSchemaVersion,
      submissionId: randomUUID(),
      locale: "zh-Hant",
      title: "商品上架工作台冒煙測試",
      description: "這筆商品只用於驗證自動公開與單件庫存，完成後會立即刪除。",
      images: [
        {
          url: "http://localhost:8000/images/test-products/01-smoke-gray-wool-short-coat.jpg",
          position: 0,
          cover: false,
        },
        {
          url: expectedCoverUrl,
          position: 1,
          cover: true,
        },
      ],
      price: { currencyCode: schema.defaultCurrency, amount: "1" },
      attributes: [
        { fieldId: "type", value: "內褲", values: [] },
        { fieldId: "material", value: "測試材質", values: [] },
        { fieldId: "size", value: "M", values: [] },
        { fieldId: "wear_duration", value: "1–2 天", values: [] },
        { fieldId: "washing_status", value: "已清洗", values: [] },
        { fieldId: "scent_intensity", value: "淡淡原味", values: [] },
        { fieldId: "scent_description", value: "僅供本機驗證", values: [] },
        { fieldId: "condition", value: "僅供本機驗證", values: [] },
        { fieldId: "color", value: "測試色", values: [] },
        { fieldId: "visible_marks", value: "乾淨無明顯痕跡", values: [] },
        { fieldId: "flaws", value: "沒有，測試完成即刪除", values: [] },
      ],
      submittedAtMs: Date.now(),
    });
    productId = result.id;

    const { data: products } = await query.graph({
      entity: "product",
      fields: [
        "id",
        "status",
        "thumbnail",
        "variants.inventory_items.inventory_item_id",
      ],
      filters: { id: productId },
    });
    const product = products[0] as
      | {
          status?: string;
          thumbnail?: string;
          variants?: Array<{
            inventory_items?: Array<{ inventory_item_id?: string }>;
          }>;
        }
      | undefined;
    const inventoryItemId = product?.variants?.[0]?.inventory_items?.[0]
      ?.inventory_item_id;

    if (
      product?.status !== ProductStatus.PUBLISHED ||
      product.thumbnail !== expectedCoverUrl ||
      !inventoryItemId
    ) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "冒煙測試商品沒有完成公開、封面設定或單件庫存項目。",
      );
    }

    const { data: inventoryLevels } = await query.graph({
      entity: "inventory_level",
      fields: ["inventory_item_id", "stocked_quantity"],
      filters: { inventory_item_id: inventoryItemId },
    });

    if (!inventoryLevels.some((level) => level.stocked_quantity === 1)) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "冒煙測試商品的庫存不是一件。",
      );
    }

    logger.info("商品上架冒煙測試通過：商品已公開且庫存為一件。");
  } finally {
    if (productId) {
      await deleteProductsWorkflow(container).run({
        input: { ids: [productId] },
      });
      logger.info("商品上架冒煙測試資料已刪除。");
    }
  }
}
