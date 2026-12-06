import {
  assertCheckoutCaseTransition,
  isCheckoutCaseTransitionAllowed,
} from "../status-transition";

describe("結帳案件狀態轉移", () => {
  it.each([
    ["awaiting_telegram", "negotiating"],
    ["negotiating", "paid"],
    ["awaiting_shipping_quote", "awaiting_payment"],
    ["awaiting_payment", "payment_review"],
    ["payment_review", "paid"],
    ["paid", "shipped"],
    ["shipped", "completed"],
  ] as const)("允許 %s 進入 %s", (current, next) => {
    expect(isCheckoutCaseTransitionAllowed(current, next)).toBe(true);
    expect(() => assertCheckoutCaseTransition(current, next)).not.toThrow();
  });

  it.each([
    ["shipped", "paid"],
    ["paid", "awaiting_payment"],
    ["completed", "negotiating"],
    ["canceled", "awaiting_telegram"],
    ["expired", "awaiting_payment"],
  ] as const)("拒絕 %s 倒退為 %s", (current, next) => {
    expect(isCheckoutCaseTransitionAllowed(current, next)).toBe(false);
    expect(() => assertCheckoutCaseTransition(current, next)).toThrow(
      "案件不能從",
    );
  });

  it("允許同一狀態的重送", () => {
    expect(isCheckoutCaseTransitionAllowed("paid", "paid")).toBe(true);
  });
});
