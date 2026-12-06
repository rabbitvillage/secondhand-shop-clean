import { getProductUploadSchema } from "../schema";

const ORIGINAL_ENV = process.env;

describe("商品上架幣別結構", () => {
  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
    delete process.env.PRODUCT_UPLOAD_CURRENCIES;
    delete process.env.PRODUCT_UPLOAD_DEFAULT_CURRENCY;
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it("未設定環境變數時提供人民幣、新台幣與美元，並預設新台幣", () => {
    const schema = getProductUploadSchema();

    expect(schema.fieldSchemaVersion).toBe(4);
    expect(schema.currencies.map((currency) => currency.code)).toEqual([
      "cny",
      "twd",
      "usd",
    ]);
    expect(schema.defaultCurrency).toBe("twd");
    expect(schema.fields.map((field) => field.id)).toEqual(
      expect.arrayContaining([
        "ship_from",
        "parcel_weight_g",
        "parcel_dimensions_cm",
        "shipping_restrictions",
      ]),
    );
  });

  it("環境變數仍可覆寫允許幣別與預設幣別", () => {
    process.env.PRODUCT_UPLOAD_CURRENCIES = "usd,cny";
    process.env.PRODUCT_UPLOAD_DEFAULT_CURRENCY = "usd";

    const schema = getProductUploadSchema();

    expect(schema.currencies.map((currency) => currency.code)).toEqual([
      "usd",
      "cny",
    ]);
    expect(schema.defaultCurrency).toBe("usd");
  });
});
