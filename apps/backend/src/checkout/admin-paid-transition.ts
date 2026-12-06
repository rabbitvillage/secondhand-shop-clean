import type { MedusaContainer } from "@medusajs/framework/types";
import { MedusaError } from "@medusajs/framework/utils";
import type { CheckoutCaseStatus } from "../modules/checkout-case/types";
import { syncMedusaOrderPayment } from "./medusa-payment-sync";

type PaymentSynchronizer = typeof syncMedusaOrderPayment;

export const syncAdminPaidTransition = async ({
  container,
  currentStatus,
  nextStatus,
  orderId,
  actorId,
  syncPayment = syncMedusaOrderPayment,
}: {
  container: MedusaContainer;
  currentStatus: CheckoutCaseStatus;
  nextStatus?: CheckoutCaseStatus;
  orderId?: string | null;
  actorId: string;
  syncPayment?: PaymentSynchronizer;
}) => {
  if (nextStatus !== "paid" || currentStatus === "paid") return;
  if (!orderId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "此案件尚未連結正式訂單，不能確認收款。",
    );
  }

  return syncPayment({
    container,
    orderId,
    capturedBy: actorId,
  });
};
