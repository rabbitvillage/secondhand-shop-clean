import {
  MANUAL_QUOTE_SHIPPING_OPTION_NAME,
  assertUsdtAllowedForShipping,
  isManualQuoteShippingName,
  parseShippingSetting,
  requiresManualShippingQuote,
  selectConfiguredRecord,
} from "../shipping-config";

describe("配送費設定", () => {
  it("接受固定配送金額", () => {
    expect(parseShippingSetting("CHECKOUT_SHIPPING_TWD", "60")).toEqual({
      kind: "fixed",
      amount: 60,
    });
    expect(parseShippingSetting("CHECKOUT_SHIPPING_CNY", "76.67")).toEqual({
      kind: "fixed",
      amount: 76.67,
    });
  });

  it("只有明確允許的欄位可使用人工報價", () => {
    expect(
      parseShippingSetting("CHECKOUT_SHIPPING_USD", "manual", {
        allowManualQuote: true,
      }),
    ).toEqual({ kind: "manual_quote" });
    expect(() =>
      parseShippingSetting("CHECKOUT_SHIPPING_TWD", "manual"),
    ).toThrow("配送金額");
  });

  it("能辨認國際運費另計配送選項", () => {
    expect(isManualQuoteShippingName(MANUAL_QUOTE_SHIPPING_OPTION_NAME)).toBe(
      true,
    );
    expect(isManualQuoteShippingName("國際標準配送")).toBe(false);
    expect(
      requiresManualShippingQuote([
        { name: MANUAL_QUOTE_SHIPPING_OPTION_NAME },
      ]),
    ).toBe(true);
    expect(requiresManualShippingQuote([{ name: "台灣標準配送" }])).toBe(false);
  });

  it("拒絕國際運費另計訂單繞過 Telegram 直接使用 USDT", () => {
    expect(() =>
      assertUsdtAllowedForShipping([
        { name: MANUAL_QUOTE_SHIPPING_OPTION_NAME },
      ]),
    ).toThrow("不能直接使用 USDT 自助付款");
    expect(() =>
      assertUsdtAllowedForShipping([{ name: "台灣標準配送" }]),
    ).not.toThrow();
  });

  it("指定名稱不存在時停止，不退回第一筆設定", () => {
    expect(() =>
      selectConfiguredRecord({
        records: [
          { id: "sloc_01", name: "台北倉" },
          { id: "sloc_02", name: "高雄倉" },
        ],
        configuredName: "不存在的倉庫",
        label: "庫存地點",
      }),
    ).toThrow("找不到指定的庫存地點");
  });

  it("未指定名稱時只允許唯一一筆設定", () => {
    expect(
      selectConfiguredRecord({
        records: [{ id: "sp_01", name: "Default" }],
        label: "配送設定檔",
      }),
    ).toEqual({ id: "sp_01", name: "Default" });
    expect(() =>
      selectConfiguredRecord({
        records: [
          { id: "sp_01", name: "Default" },
          { id: "sp_02", name: "Oversize" },
        ],
        label: "配送設定檔",
      }),
    ).toThrow("無法安全自動選取");
  });
});
