export const checkoutCaseModes = [
  "telegram_assisted",
  "usdt_trc20",
] as const;

export type CheckoutCaseMode = (typeof checkoutCaseModes)[number];

export const checkoutCaseStatuses = [
  "draft",
  "awaiting_telegram",
  "negotiating",
  "awaiting_shipping_quote",
  "awaiting_payment",
  "payment_review",
  "paid",
  "ready_to_ship",
  "shipped",
  "completed",
  "canceled",
  "expired",
] as const;

export type CheckoutCaseStatus = (typeof checkoutCaseStatuses)[number];

export const checkoutPayerTypes = [
  "self",
  "third_party",
  "exchange",
] as const;

export type CheckoutPayerType = (typeof checkoutPayerTypes)[number];

export const checkoutActorTypes = [
  "customer",
  "telegram_customer",
  "owner",
  "system",
] as const;

export type CheckoutActorType = (typeof checkoutActorTypes)[number];
