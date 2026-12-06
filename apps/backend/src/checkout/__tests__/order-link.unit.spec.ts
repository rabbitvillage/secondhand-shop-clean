import {
  assertOrderCanBeLinked,
  findConflictingCheckoutCaseId,
  getOrderLinkLockKeys,
} from "../order-link";
import { getCheckoutCaseLockKeys } from "../checkout-case-lock";

const base = {
  customerId: "cus_01",
  cartId: "cart_01",
  order: {
    id: "order_01",
    customer_id: "cus_01",
    cart_id: "cart_01",
  },
  checkoutCase: {
    id: "case_01",
    customer_id: "cus_01",
    cart_id: "cart_01",
    order_id: null,
  },
};

describe("結帳案件與正式訂單綁定", () => {
  it("以保留清單與正式訂單建立固定順序的鎖定鍵", () => {
    expect(getOrderLinkLockKeys("cart_01", "order_01")).toEqual([
      "checkout-cart:cart_01",
      "checkout-order:order_01",
    ]);
    expect(
      getCheckoutCaseLockKeys(
        "case_01",
        getOrderLinkLockKeys("cart_01", "order_01"),
      ),
    ).toEqual([
      "checkout-cart:cart_01",
      "checkout-case:case_01",
      "checkout-order:order_01",
    ]);
  });

  it("只接受由同一保留清單建立的會員訂單", () => {
    expect(() => assertOrderCanBeLinked(base)).not.toThrow();
    expect(() =>
      assertOrderCanBeLinked({
        ...base,
        order: { ...base.order, cart_id: "cart_other" },
      }),
    ).toThrow("找不到由此保留清單建立");
  });

  it("拒絕把案件改綁到另一張訂單", () => {
    expect(() =>
      assertOrderCanBeLinked({
        ...base,
        checkoutCase: {
          ...base.checkoutCase,
          order_id: "order_existing",
        },
      }),
    ).toThrow("不能改綁");
  });

  it("允許同一案件與同一訂單重送", () => {
    expect(() =>
      assertOrderCanBeLinked({
        ...base,
        checkoutCase: {
          ...base.checkoutCase,
          order_id: base.order.id,
        },
      }),
    ).not.toThrow();
  });

  it("拒絕一張訂單連到兩個案件", () => {
    expect(() =>
      assertOrderCanBeLinked({
        ...base,
        conflictingCheckoutCaseId: "case_other",
      }),
    ).toThrow("已連結其他結帳案件");
  });

  it("即使第一筆是目前案件，仍會找出後續衝突案件", () => {
    expect(
      findConflictingCheckoutCaseId("case_01", [
        { id: "case_01" },
        { id: "case_other" },
      ]),
    ).toBe("case_other");
  });
});
