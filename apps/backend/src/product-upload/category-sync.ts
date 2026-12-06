export const FALLBACK_CATEGORY_NAME = "其他";

export type CategoryRecord = {
  id: string;
  name: string;
};

/**
 * 依商品類型（自由文字）解析應掛的衣物分類。
 *
 * 規則刻意保持可預測：
 * 1. 類型文字去除前後空白後，與分類名稱完全相同 → 掛該分類。
 * 2. 沒有完全命中 → 掛「其他」。
 * 3. 連「其他」分類都不存在 → 回傳 null，由呼叫端決定要不要繼續。
 */
export const resolveCategoryIdForType = ({
  typeValue,
  categories,
}: {
  typeValue?: string | null;
  categories: CategoryRecord[];
}): { categoryId: string | null; matched: "exact" | "fallback" | "none" } => {
  const normalized = typeValue?.trim();

  if (normalized) {
    const exact = categories.find(
      (category) => category.name.trim() === normalized,
    );
    if (exact) {
      return { categoryId: exact.id, matched: "exact" };
    }
  }

  const fallback = categories.find(
    (category) => category.name.trim() === FALLBACK_CATEGORY_NAME,
  );
  if (fallback) {
    return { categoryId: fallback.id, matched: "fallback" };
  }

  return { categoryId: null, matched: "none" };
};

type DynamicAttribute = {
  id?: string;
  value?: string | null;
};

/**
 * 從既有商品的 metadata.product_attributes 取回上架時填寫的商品類型，
 * 供回填腳本使用。
 */
export const getTypeValueFromProductMetadata = (
  metadata?: Record<string, unknown> | null,
) => {
  const attributes = metadata?.product_attributes;
  if (!Array.isArray(attributes)) return null;
  const typeAttribute = (attributes as DynamicAttribute[]).find(
    (attribute) => attribute?.id === "type",
  );
  const value = typeAttribute?.value;
  return typeof value === "string" && value.trim() ? value : null;
};
