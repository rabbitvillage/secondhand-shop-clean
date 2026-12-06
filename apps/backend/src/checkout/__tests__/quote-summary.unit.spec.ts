import { formatCheckoutQuoteSummary } from "../quote-summary";

describe("訂單自助查詢摘要", () => {
  it("只用訂單編號產生唯讀狀態摘要", () => {
    expect(
      formatCheckoutQuoteSummary({
        reference: "shop-20260718-000001",
        checkoutCase: {
          status: "awaiting_shipping_quote",
          currency_code: "twd",
          cart_total: 100,
          shipping_amount: null,
        },
      }),
    ).toBe(
      [
        "訂單編號：SHOP-20260718-000001",
        "交易狀態：等待配送報價",
        "商品金額：100 TWD",
        "配送費：待確認",
      ].join("\n"),
    );
  });
});
