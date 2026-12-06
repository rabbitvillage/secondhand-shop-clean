import {
  getTypeValueFromProductMetadata,
  resolveCategoryIdForType,
} from "../category-sync";

const categories = [
  { id: "cat_underwear", name: "內褲" },
  { id: "cat_bra", name: "胸罩內衣" },
  { id: "cat_socks", name: "襪子" },
  { id: "cat_home", name: "居家服" },
  { id: "cat_other", name: "其他" },
];

describe("resolveCategoryIdForType", () => {
  it("類型完全命中分類名稱時掛該分類", () => {
    expect(
      resolveCategoryIdForType({ typeValue: "內褲", categories }),
    ).toEqual({ categoryId: "cat_underwear", matched: "exact" });
  });

  it("類型前後空白不影響命中", () => {
    expect(
      resolveCategoryIdForType({ typeValue: "  襪子  ", categories }),
    ).toEqual({ categoryId: "cat_socks", matched: "exact" });
  });

  it("自由文字沒有命中時落到「其他」", () => {
    expect(
      resolveCategoryIdForType({ typeValue: "蕾絲背心", categories }),
    ).toEqual({ categoryId: "cat_other", matched: "fallback" });
  });

  it("類型未填時落到「其他」", () => {
    expect(resolveCategoryIdForType({ typeValue: "", categories })).toEqual({
      categoryId: "cat_other",
      matched: "fallback",
    });
    expect(
      resolveCategoryIdForType({ typeValue: undefined, categories }),
    ).toEqual({ categoryId: "cat_other", matched: "fallback" });
  });

  it("部分相符不算命中，仍落到「其他」", () => {
    expect(
      resolveCategoryIdForType({ typeValue: "內褲收納袋", categories }),
    ).toEqual({ categoryId: "cat_other", matched: "fallback" });
  });

  it("連「其他」都不存在時回報 none", () => {
    expect(
      resolveCategoryIdForType({
        typeValue: "背心",
        categories: [{ id: "cat_a", name: "上身" }],
      }),
    ).toEqual({ categoryId: null, matched: "none" });
  });
});

describe("getTypeValueFromProductMetadata", () => {
  it("從 metadata.product_attributes 取回 type 值", () => {
    expect(
      getTypeValueFromProductMetadata({
        product_attributes: [
          { id: "brand", value: "無" },
          { id: "type", value: "居家服" },
        ],
      }),
    ).toBe("居家服");
  });

  it("metadata 缺漏或格式不符時回傳 null", () => {
    expect(getTypeValueFromProductMetadata(null)).toBeNull();
    expect(getTypeValueFromProductMetadata({})).toBeNull();
    expect(
      getTypeValueFromProductMetadata({ product_attributes: "not-array" }),
    ).toBeNull();
    expect(
      getTypeValueFromProductMetadata({
        product_attributes: [{ id: "type", value: "  " }],
      }),
    ).toBeNull();
  });
});
