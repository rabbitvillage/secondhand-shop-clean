import { getProductUploadSchema } from "../schema";
import { ProductSubmission } from "../types";
import { validateProductSubmission } from "../validation";

const makeSubmission = (): ProductSubmission => {
  const schema = getProductUploadSchema();
  return {
    contractVersion: schema.contractVersion,
    fieldSchemaVersion: schema.fieldSchemaVersion,
    submissionId: "7d9af5a8-4a64-4ef5-ae5c-f0de625a40a9",
    locale: "zh-Hant",
    title: "煙灰羊毛短大衣",
    description: "完整商品說明",
    images: [
      {
        url: "http://localhost:8100/uploads/example.jpg",
        position: 0,
        cover: true,
      },
    ],
    price: { currencyCode: schema.defaultCurrency, amount: "62" },
    attributes: [
      { fieldId: "type", value: "內褲", values: [] },
      { fieldId: "material", value: "棉", values: [] },
      { fieldId: "size", value: "M", values: [] },
      { fieldId: "wear_duration", value: "1–2 天", values: [] },
      { fieldId: "washing_status", value: "未清洗", values: [] },
      { fieldId: "scent_intensity", value: "中等", values: [] },
      { fieldId: "scent_description", value: "測試味道描述", values: [] },
      { fieldId: "condition", value: "保存良好", values: [] },
      { fieldId: "color", value: "黑色", values: [] },
      { fieldId: "visible_marks", value: "乾淨無明顯痕跡", values: [] },
      { fieldId: "flaws", value: "沒有明顯瑕疵", values: [] },
    ],
    submittedAtMs: Date.now(),
  };
};

describe("商品上架資料驗證", () => {
  it("接受完整的單件商品資料", () => {
    expect(validateProductSubmission(makeSubmission()).title).toBe(
      "煙灰羊毛短大衣",
    );
  });

  it("接受自由填寫的商品類型", () => {
    const submission = makeSubmission();
    const typeAttribute = submission.attributes.find(
      (attribute) => attribute.fieldId === "type",
    );
    if (!typeAttribute) throw new Error("測試資料缺少商品類型。");
    typeAttribute.value = "客製拼接背心";

    const validated = validateProductSubmission(submission);

    expect(
      validated.attributes.find((attribute) => attribute.fieldId === "type")
        ?.value,
    ).toBe("客製拼接背心");
  });

  it("拒絕缺少必要動態欄位的資料", () => {
    const submission = makeSubmission();
    submission.attributes = submission.attributes.filter(
      (attribute) => attribute.fieldId !== "flaws",
    );

    expect(() => validateProductSubmission(submission)).toThrow(
      "請填寫瑕疵說明",
    );
  });

  it("拒絕沒有封面圖片的資料", () => {
    const submission = makeSubmission();
    submission.images[0].cover = false;

    expect(() => validateProductSubmission(submission)).toThrow(
      "請指定且只能指定一張封面圖片",
    );
  });
});
