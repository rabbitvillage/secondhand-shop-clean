import { MedusaError } from "@medusajs/framework/utils";
import type { CheckoutCaseStatus } from "../modules/checkout-case/types";

const allowedTransitions: Record<
  CheckoutCaseStatus,
  readonly CheckoutCaseStatus[]
> = {
  draft: [
    "awaiting_telegram",
    "awaiting_shipping_quote",
    "awaiting_payment",
    "canceled",
    "expired",
  ],
  awaiting_telegram: [
    "negotiating",
    "awaiting_shipping_quote",
    "canceled",
    "expired",
  ],
  negotiating: [
    "awaiting_shipping_quote",
    "awaiting_payment",
    "paid",
    "canceled",
    "expired",
  ],
  awaiting_shipping_quote: [
    "negotiating",
    "awaiting_payment",
    "canceled",
    "expired",
  ],
  awaiting_payment: [
    "payment_review",
    "paid",
    "canceled",
    "expired",
  ],
  payment_review: ["paid", "canceled", "expired"],
  paid: ["ready_to_ship", "shipped"],
  ready_to_ship: ["shipped"],
  shipped: ["completed"],
  completed: [],
  canceled: [],
  expired: [],
};

export const isCheckoutCaseTransitionAllowed = (
  current: CheckoutCaseStatus,
  next: CheckoutCaseStatus,
) => current === next || allowedTransitions[current].includes(next);

export const assertCheckoutCaseTransition = (
  current: CheckoutCaseStatus,
  next: CheckoutCaseStatus,
) => {
  if (!isCheckoutCaseTransitionAllowed(current, next)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `案件不能從 ${current} 變更為 ${next}。`,
    );
  }
};
