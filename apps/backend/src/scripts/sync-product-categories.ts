import { MedusaContainer } from "@medusajs/framework";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";
import {
  getTypeValueFromProductMetadata,
  resolveCategoryIdForType,
  type CategoryRecord,
} from "../product-upload/category-sync";

/**
 * 既有商品的「商品類型 → 衣物分類」回填腳本。
 *
 * 規則與上架自動同步一致：類型完全命中分類名就掛該分類，否則掛「其他」。
 * 只處理「目前沒有任何分類」的商品；已掛分類的商品一律不動。
 *
 * 預設為 dry run（模擬執行，不會真的寫入），只列出將要變更的商品。
 * 要真的寫入，必須設定 CONFIRM_PRODUCT_CATEGORY_SYNC=yes。
 */

type ProductRecord = {
  id: string;
  title: string;
  status?: string;
  metadata?: Record<string, unknown> | null;
  categories?: Array<{ id: string }> | null;
};

export default async function syncProductCategories({
  container,
}: {
  container: MedusaContainer;
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const confirmed = process.env.CONFIRM_PRODUCT_CATEGORY_SYNC === "yes";

  const { data: categoriesData } = await query.graph({
    entity: "product_category",
    fields: ["id", "name"],
  });
  const categories = categoriesData as CategoryRecord[];
  if (!categories.length) {
    logger.error("資料庫沒有任何分類，先建立分類再執行。");
    return;
  }

  const { data: productsData } = await query.graph({
    entity: "product",
    fields: ["id", "title", "status", "metadata", "categories.id"],
  });
  const products = productsData as ProductRecord[];

  const plans: Array<{
    productId: string;
    title: string;
    typeValue: string | null;
    categoryId: string;
    matched: "exact" | "fallback";
  }> = [];

  for (const product of products) {
    if (product.categories?.length) continue; // 已掛分類的不動

    const typeValue = getTypeValueFromProductMetadata(product.metadata);
    const resolution = resolveCategoryIdForType({ typeValue, categories });
    if (resolution.matched === "none" || !resolution.categoryId) {
      logger.warn(
        `商品「${product.title}」（${product.id}）無法解析分類，略過。`,
      );
      continue;
    }
    plans.push({
      productId: product.id,
      title: product.title,
      typeValue,
      categoryId: resolution.categoryId,
      matched: resolution.matched,
    });
  }

  if (!plans.length) {
    logger.info("沒有需要回填分類的商品。");
    return;
  }

  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
  for (const plan of plans) {
    logger.info(
      `${confirmed ? "回填" : "[dry run] 將回填"}：「${plan.title}」類型「${
        plan.typeValue || "（未填）"
      }」→ 分類「${categoryNames.get(plan.categoryId)}」（${
        plan.matched === "exact" ? "完全命中" : "落到其他"
      }）`,
    );
  }

  if (!confirmed) {
    logger.info(
      `dry run 結束，共 ${plans.length} 件待回填。要寫入請設 CONFIRM_PRODUCT_CATEGORY_SYNC=yes 後重跑。`,
    );
    return;
  }

  for (const plan of plans) {
    await updateProductsWorkflow(container).run({
      input: {
        products: [
          {
            id: plan.productId,
            category_ids: [plan.categoryId],
          },
        ],
      },
    });
  }
  logger.info(`回填完成，共 ${plans.length} 件。前台分類頁有持久快取，稍後再驗收。`);
}
