import type { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  ensureMedusaOrderShipped,
  syncCheckoutCaseShippedFromMedusa,
} from "../checkout/medusa-fulfillment-sync";

export default async function reconcileOrderShipment({
  container,
}: {
  container: MedusaContainer;
}) {
  if (process.env.CONFIRM_ORDER_SHIPMENT_RECONCILIATION !== "yes") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "修復訂單出貨前必須設定 CONFIRM_ORDER_SHIPMENT_RECONCILIATION=yes。",
    );
  }
  const orderId = process.env.RECONCILE_ORDER_ID?.trim();
  if (!orderId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "缺少 RECONCILE_ORDER_ID。",
    );
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const results = await ensureMedusaOrderShipped({
    container,
    orderId,
    createdBy: "shipment-reconciliation",
  });
  for (const result of results) {
    await syncCheckoutCaseShippedFromMedusa({
      container,
      orderId,
      fulfillmentId: result.fulfillment_id,
    });
  }
  logger.info(
    `Order shipment reconciliation completed for ${orderId}: ${results
      .map((result) => `${result.fulfillment_id}:${result.action}`)
      .join(", ")}`,
  );
}
