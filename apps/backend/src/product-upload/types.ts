export type ProductUploadLocale = "zh-Hant" | "zh-Hans";

export type LocalizedText = {
  zhHant: string;
  zhHans: string;
};

export type ProductUploadFieldKind =
  | "text"
  | "textarea"
  | "suggestion"
  | "choice"
  | "multi-choice";

export type ProductUploadFieldOption = {
  value: string;
  label: LocalizedText;
};

export type ProductUploadFieldDefinition = {
  id: string;
  label: LocalizedText;
  help: LocalizedText;
  placeholder: LocalizedText;
  kind: ProductUploadFieldKind;
  required: boolean;
  options?: ProductUploadFieldOption[];
};

export type ProductUploadCurrency = {
  code: string;
  label: LocalizedText;
};

export type ProductUploadSchema = {
  contractVersion: number;
  fieldSchemaVersion: number;
  maxImages: number;
  maxImageBytes: number;
  defaultCurrency: string;
  currencies: ProductUploadCurrency[];
  fields: ProductUploadFieldDefinition[];
};

export type ProductUploadImage = {
  url: string;
  position: number;
  cover: boolean;
};

export type ProductUploadMoney = {
  currencyCode: string;
  amount: string;
};

export type ProductUploadAttribute = {
  fieldId: string;
  value: string;
  values: string[];
};

export type ProductSubmission = {
  contractVersion: number;
  fieldSchemaVersion: number;
  submissionId: string;
  locale: ProductUploadLocale;
  title: string;
  description: string;
  images: ProductUploadImage[];
  price: ProductUploadMoney;
  attributes: ProductUploadAttribute[];
  submittedAtMs: number;
};

export type PublishedProductResult = {
  id: string;
  handle: string;
  duplicate: boolean;
};
