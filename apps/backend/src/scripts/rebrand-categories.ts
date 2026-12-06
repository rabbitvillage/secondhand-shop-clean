import { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  createProductCategoriesWorkflow,
  updateProductCategoriesWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows";

/**
 * 一次性改版腳本（rebrand『品牌改版』）：把服飾分類改名為示範寄售商店的貼身私物分類。
 *
 * 上身／外套／下身／配件 → 胸罩內衣／居家服／內褲／襪子，並補上「其他」。
 * 同時把本機結帳測試商品（外套）改綁到「其他」。
 * 只該在本機兩區基線資料庫執行；gated by CONFIRM_REBRAND_CATEGORIES=yes。
 */

const RENAME: Array<[string, string]> = [
  ["下身", "內褲"],
  ["上身", "胸罩內衣"],
  ["配件", "襪子"],
  ["外套", "居家服"],
];
const FINAL_CATEGORIES = ["內褲", "胸罩內衣", "襪子", "居家服", "其他"];
const TEST_PRODUCT_HANDLE = "local-dev-checkout-test-jacket";
const TEST_PRODUCT_CATEGORY = "其他";

export default async function rebrandCategories({
  container,
}: {
  container: MedusaContainer;
}) {
  if (process.env.CONFIRM_REBRAND_CATEGORIES !== "yes") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Refusing to run. Set CONFIRM_REBRAND_CATEGORIES=yes to rebrand categories on the local dev database.",
    );
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);

  const { data: categories } = await query.graph({
    entity: "product_category",
    fields: ["id", "name", "handle"],
  });

  // 1) 既有分類改名（name 與 handle 一併更新，讓前台網址一致）。
  for (const [oldName, newName] of RENAME) {
    const cat = categories.find((c) => c.name === oldName);
    if (!cat) {
      continue;
    }
    await updateProductCategoriesWorkflow(container).run({
      input: {
        selector: { id: cat.id },
        update: { name: newName, handle: newName },
      },
    });
    logger.info(`分類改名：${oldName} → ${newName}`);
  }

  // 2) 補上尚未存在的分類（例如「其他」）。
  const { data: afterRename } = await query.graph({
    entity: "product_category",
    fields: ["id", "name"],
  });
  const existing = new Set(afterRename.map((c) => c.name));
  const toCreate = FINAL_CATEGORIES.filter((name) => !existing.has(name));
  if (toCreate.length) {
    await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: toCreate.map((name) => ({
          name,
          handle: name,
          is_active: true,
        })),
      },
    });
    logger.info(`新增分類：${toCreate.join("、")}`);
  }

  // 3) 把測試商品（保留外套原樣）改綁到「其他」。
  const { data: finalCats } = await query.graph({
    entity: "product_category",
    fields: ["id", "name"],
  });
  const target = finalCats.find((c) => c.name === TEST_PRODUCT_CATEGORY);
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
    filters: { handle: TEST_PRODUCT_HANDLE },
  });
  if (target && products.length) {
    await updateProductsWorkflow(container).run({
      input: {
        products: [{ id: products[0].id, category_ids: [target.id] }],
      },
    });
    logger.info(`測試商品改綁分類：${TEST_PRODUCT_CATEGORY}`);
  }

  logger.info("分類改版完成。");
}
