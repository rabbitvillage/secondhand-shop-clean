import { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  MedusaError,
  ProductStatus,
} from "@medusajs/framework/utils";
import {
  createInventoryLevelsWorkflow,
  createProductsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows";

/**
 * 本機開發用測試商品：讓 /tw/checkout 有東西可以走完整結帳流程。
 *
 * 只建立 1 件已發佈、單件庫存、帶 twd 與 cny 價格的商品。
 * 只該在本機兩區基線資料庫上執行；正式環境沒有任何理由跑這個腳本。
 */

const REQUIRED_CONFIRMATION = "yes";
const TEST_HANDLE = "local-dev-checkout-test-jacket";

// 測試商品的商品圖（image URL『圖片網址』）。以 LSky Pro 圖床網址保存，
// 可用環境變數 TEST_PRODUCT_IMAGE_URL 覆寫。
const TEST_PRODUCT_IMAGE_URL =
  process.env.TEST_PRODUCT_IMAGE_URL?.trim() ||
  "https://img.example.com/i/test-product.png";

const readAmount = (name: string, fallback: number) => {
  const raw = process.env[name]?.trim();
  if (!raw || !raw.length) {
    return fallback;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `${name} must be a positive number. Received: ${raw}`,
    );
  }
  return parsed;
};

export default async function localTestProduct({
  container,
}: {
  container: MedusaContainer;
}) {
  if (process.env.CONFIRM_LOCAL_TEST_PRODUCT !== REQUIRED_CONFIRMATION) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Refusing to create test product. Set CONFIRM_LOCAL_TEST_PRODUCT=yes to run on the local dev database.",
    );
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);

  const twdPrice = readAmount("TEST_PRODUCT_TWD", 680);
  const cnyPrice = readAmount("TEST_PRODUCT_CNY", 155);

  const { data: existing } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
    filters: { handle: TEST_HANDLE },
  });
  if (existing.length) {
    // 商品已存在：不重複建立，但更新商品圖（讓既有測試商品也套用最新圖片）。
    await updateProductsWorkflow(container).run({
      input: {
        products: [
          {
            id: existing[0].id,
            thumbnail: TEST_PRODUCT_IMAGE_URL,
            images: [{ url: TEST_PRODUCT_IMAGE_URL }],
          },
        ],
      },
    });
    logger.info(
      `測試商品已存在（${TEST_HANDLE}），已更新商品圖：${TEST_PRODUCT_IMAGE_URL}`,
    );
    return;
  }

  const [
    { data: categories },
    { data: shippingProfiles },
    { data: salesChannels },
    { data: stockLocations },
  ] = await Promise.all([
    query.graph({ entity: "product_category", fields: ["id", "name"] }),
    query.graph({ entity: "shipping_profile", fields: ["id", "name"] }),
    query.graph({ entity: "sales_channel", fields: ["id", "name"] }),
    query.graph({ entity: "stock_location", fields: ["id", "name"] }),
  ]);

  const outerwear = categories.find((category) => category.name === "其他");
  const shippingProfile = shippingProfiles[0];
  const salesChannel = salesChannels[0];
  const stockLocation = stockLocations[0];

  if (!shippingProfile || !salesChannel || !stockLocation) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Two-region baseline data is required first. Run seed:local-baseline before this script.",
    );
  }

  logger.info("建立本機結帳測試商品...");
  await createProductsWorkflow(container).run({
    input: {
      products: [
        {
          title: "【本機測試】靛藍工裝外套",
          handle: TEST_HANDLE,
          description:
            "本機開發測試商品，用於驗證台灣結帳與地址流程。非實際販售品。",
          status: ProductStatus.PUBLISHED,
          thumbnail: TEST_PRODUCT_IMAGE_URL,
          images: [{ url: TEST_PRODUCT_IMAGE_URL }],
          shipping_profile_id: shippingProfile.id,
          ...(outerwear ? { category_ids: [outerwear.id] } : {}),
          metadata: {
            condition: "測試資料",
            brand: "無品牌標示",
            source_note: "本機開發測試商品，僅供結帳流程驗證。",
            test_data: true,
          },
          options: [
            {
              title: "件數",
              values: ["單件"],
            },
          ],
          variants: [
            {
              title: "單件庫存",
              sku: "LOCAL-DEV-TEST-001",
              manage_inventory: true,
              options: { 件數: "單件" },
              prices: [
                { amount: twdPrice, currency_code: "twd" },
                { amount: cnyPrice, currency_code: "cny" },
              ],
            },
          ],
          sales_channels: [{ id: salesChannel.id }],
        },
      ],
    },
  });

  const { data: created } = await query.graph({
    entity: "product",
    fields: ["id", "variants.inventory_items.inventory_item_id"],
    filters: { handle: TEST_HANDLE },
  });
  const inventoryItemId =
    created[0]?.variants?.[0]?.inventory_items?.[0]?.inventory_item_id;
  if (!inventoryItemId) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Test product was created but no inventory item was found.",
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

  logger.info(
    `完成：${TEST_HANDLE}，TWD ${twdPrice} / CNY ${cnyPrice}，單件庫存於「${stockLocation.name}」。`,
  );
}
