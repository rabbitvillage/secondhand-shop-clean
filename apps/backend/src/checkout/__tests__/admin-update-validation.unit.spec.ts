import { validateCheckoutCaseAdminUpdate } from "../admin-update-validation";

describe("管理端案件更新驗證", () => {
  it("正規化安全的運費與配送資料", () => {
    expect(
      validateCheckoutCaseAdminUpdate({
        status: "ready_to_ship",
        shipping_amount: 60,
        shipping_currency: " TWD ",
        carrier: " 中華郵政 ",
        tracking_number: " RR123456789TW ",
      }),
    ).toEqual({
      status: "ready_to_ship",
      shipping_amount: 60,
      shipping_currency: "twd",
      carrier: "中華郵政",
      tracking_number: "RR123456789TW",
    });
  });

  it.each([-1, Number.POSITIVE_INFINITY, "60"])(
    "拒絕不安全的配送費 %p",
    (shippingAmount) => {
      expect(() =>
        validateCheckoutCaseAdminUpdate({
          shipping_amount: shippingAmount,
        }),
      ).toThrow("配送費必須");
    },
  );

  it("拒絕任意配送幣別", () => {
    expect(() =>
      validateCheckoutCaseAdminUpdate({ shipping_currency: "bitcoin" }),
    ).toThrow("配送幣別");
  });

  it("限制承運商與追蹤碼長度", () => {
    expect(() =>
      validateCheckoutCaseAdminUpdate({ carrier: "a".repeat(101) }),
    ).toThrow("承運商不可超過");
    expect(() =>
      validateCheckoutCaseAdminUpdate({ tracking_number: "a".repeat(201) }),
    ).toThrow("追蹤碼不可超過");
  });
});
