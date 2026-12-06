import type { MedusaContainer } from "@medusajs/framework/types";

type CheckoutCaseForRecheck = {
  id: string;
  payment_session_id?: string | null;
  tx_hash?: string | null;
  metadata?: Record<string, unknown> | null;
};

export const isRetryableTrc20Case = (
  _checkoutCase: CheckoutCaseForRecheck,
) => false;

export default async function recheckTrc20Payments(
  _container: MedusaContainer,
) {
  // Until transaction ownership can be proven safely, every payment_review
  // case remains under manual review. This includes legacy rows with tx_hash.
  await Promise.resolve();
}

export const config = {
  name: "recheck-trc20-payments",
  schedule: "*/5 * * * *",
};
