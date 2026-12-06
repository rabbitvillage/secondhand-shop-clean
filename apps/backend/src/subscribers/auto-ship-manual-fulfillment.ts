import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework";
import { OrderWorkflowEvents } from "@medusajs/framework/utils";
import {
  shipMedusaFulfillment,
  syncCheckoutCaseShippedFromMedusa,
} from "../checkout/medusa-fulfillment-sync";

type FulfillmentCreatedEvent = {
  order_id: string;
  fulfillment_id: string;
};

export default async function autoShipManualFulfillment({
  event: { data },
  container,
}: SubscriberArgs<FulfillmentCreatedEvent>) {
  await shipMedusaFulfillment({
    container,
    orderId: data.order_id,
    fulfillmentId: data.fulfillment_id,
    createdBy: "fulfillment-created-subscriber",
  });
  await syncCheckoutCaseShippedFromMedusa({
    container,
    orderId: data.order_id,
    fulfillmentId: data.fulfillment_id,
  });
}

export const config: SubscriberConfig = {
  event: OrderWorkflowEvents.FULFILLMENT_CREATED,
  context: {
    subscriberId: "auto-ship-manual-fulfillment",
  },
};
