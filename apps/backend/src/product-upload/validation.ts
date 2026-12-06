import { MedusaError } from "@medusajs/framework/utils";
import { getProductUploadSchema } from "./schema";
import { ProductSubmission, ProductUploadAttribute } from "./types";

const SUBMISSION_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PRICE_PATTERN = /^\d{1,8}(?:\.\d{1,2})?$/;

const invalid = (message: string): never => {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message);
};

const cleanText = (value: string, maximum: number, fieldName: string) => {
  const cleaned = value.trim();
  if (cleaned.length > maximum) {
    invalid(`${fieldName}不可超過 ${maximum} 個字。`);
  }
  return cleaned;
};

const validateUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const normalizeAttribute = (
  attribute: ProductUploadAttribute,
): ProductUploadAttribute => ({
  fieldId: attribute.fieldId.trim(),
  value: attribute.value.trim(),
  values: attribute.values.map((value) => value.trim()).filter(Boolean),
});

export const validateProductSubmission = (
  input: ProductSubmission,
): ProductSubmission => {
  const schema = getProductUploadSchema();

  if (input.contractVersion !== schema.contractVersion) {
    invalid("商品封包版本不相容，請重新整理上架頁面後再試一次。");
  }

  if (input.fieldSchemaVersion !== schema.fieldSchemaVersion) {
    invalid("商品欄位版本已更新，請重新整理上架頁面後再填寫。");
  }

  if (!SUBMISSION_ID_PATTERN.test(input.submissionId)) {
    invalid("本次提交識別碼格式不正確。");
  }

  if (input.locale !== "zh-Hant" && input.locale !== "zh-Hans") {
    invalid("介面語言設定不正確。");
  }

  const title = cleanText(input.title, 120, "商品名稱");
  const description = cleanText(input.description, 5000, "商品說明");

  if (!title) invalid("請填寫商品名稱。");
  if (!description) invalid("請填寫商品說明。");

  if (!input.images.length) invalid("請至少上傳一張商品圖片。");
  if (input.images.length > schema.maxImages) {
    invalid(`商品圖片不可超過 ${schema.maxImages} 張。`);
  }

  const imageUrls = new Set<string>();
  const imagePositions = new Set<number>();
  let coverCount = 0;

  for (const image of input.images) {
    if (!validateUrl(image.url)) invalid("商品圖片網址格式不正確。");
    if (image.url.length > 2048) invalid("商品圖片網址過長。");
    if (imageUrls.has(image.url)) invalid("同一張商品圖片不可重複加入。");
    if (imagePositions.has(image.position)) invalid("商品圖片順序不可重複。");
    imageUrls.add(image.url);
    imagePositions.add(image.position);
    if (image.cover) coverCount += 1;
  }

  if (coverCount !== 1) invalid("請指定且只能指定一張封面圖片。");

  const currencyCode = input.price.currencyCode.trim().toLowerCase();
  const allowedCurrencies = new Set(
    schema.currencies.map((currency) => currency.code),
  );
  if (!allowedCurrencies.has(currencyCode)) invalid("所選幣別目前不可使用。");

  const amount = input.price.amount.trim();
  if (!PRICE_PATTERN.test(amount) || Number(amount) <= 0) {
    invalid("價格必須是大於零、最多兩位小數的數字。");
  }

  const fieldMap = new Map(schema.fields.map((field) => [field.id, field]));
  const received = new Map<string, ProductUploadAttribute>();

  for (const rawAttribute of input.attributes) {
    const attribute = normalizeAttribute(rawAttribute);
    const field = fieldMap.get(attribute.fieldId);

    if (!field) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "商品資料包含目前表單沒有的欄位。",
      );
    }
    if (received.has(attribute.fieldId)) invalid("同一個商品欄位不可重複送出。");

    if (field.kind === "choice" && attribute.value) {
      const allowed = new Set((field.options || []).map((option) => option.value));
      if (!allowed.has(attribute.value)) invalid(`${field.label.zhHant}選項不正確。`);
    }

    if (field.kind === "multi-choice" && attribute.values.length) {
      const allowed = new Set((field.options || []).map((option) => option.value));
      if (attribute.values.some((value) => !allowed.has(value))) {
        invalid(`${field.label.zhHant}選項不正確。`);
      }
    }

    received.set(attribute.fieldId, attribute);
  }

  const attributes: ProductUploadAttribute[] = [];
  for (const field of schema.fields) {
    const attribute = received.get(field.id) || {
      fieldId: field.id,
      value: "",
      values: [],
    };
    const hasValue = Boolean(attribute.value || attribute.values.length);

    if (field.required && !hasValue) invalid(`請填寫${field.label.zhHant}。`);
    if (attribute.value.length > 3000) invalid(`${field.label.zhHant}內容過長。`);
    if (attribute.values.some((value) => value.length > 500)) {
      invalid(`${field.label.zhHant}選項內容過長。`);
    }
    if (hasValue) attributes.push(attribute);
  }

  const submittedAtMs = Math.trunc(input.submittedAtMs);
  if (!Number.isSafeInteger(submittedAtMs) || submittedAtMs <= 0) {
    invalid("提交時間格式不正確。");
  }

  const images = [...input.images]
    .sort((left, right) => left.position - right.position)
    .map((image, position) => ({ ...image, position }));

  return {
    ...input,
    submissionId: input.submissionId.toLowerCase(),
    title,
    description,
    images,
    price: { currencyCode, amount },
    attributes,
    submittedAtMs,
  };
};
