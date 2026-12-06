import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  createOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
} from "@medusajs/medusa/core-flows";
import { CHECKOUT_CASE_MODULE } from "../modules/checkout-case";
import type CheckoutCaseModuleService from "../modules/checkout-case/service";
import type { CheckoutCaseStatus } from "../modules/checkout-case/types";
import { isCheckoutCaseTransitionAllowed } from "./status-transition";
import { withLockedCheckoutCase } from "./checkout-case-lock";

type OrderItemSnapshot = {
  id: string;
  quantity: number | string;
};

type FulfillmentItemSnapshot = {
  line_item_id: string;
  quantity: number | string;
};

type FulfillmentSnapshot = {
  id: string;
  shipped_at?: string | Date | null;
  canceled_at?: string | Date | null;
  items?: FulfillmentItemSnapshot[] | null;
};

type OrderFulfillmentSnapshot = {
  id: string;
  items?: OrderItemSnapshot[] | null;
  fulfillments?: FulfillmentSnapshot[] | null;
};

type ShipmentQuery = {
  graph: (input: Record<string, unknown>) => Promise<{ data: unknown[] }>;
};

const shipmentFields = [
  "id",
  "items.id",
  "items.quantity",
  "fulfillments.id",
  "fulfillments.shipped_at",
  "fulfillments.canceled_at",
  "fulfillments.items.line_item_id",
  "fulfillments.items.quantity",
];

const readOrderShipment = async (
  container: MedusaContainer,
  orderId: string,
) => {
  const query = container.resolve(
    ContainerRegistrationKeys.QUERY,
  ) as ShipmentQuery;
  const { data } = await query.graph({
    entity: "order",
    fields: shipmentFields,
    filters: { id: orderId },
  });
  const order = data[0] as OrderFulfillmentSnapshot | undefined;
  if (!order) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "找不到要回寫出貨狀態的 Medusa 訂單。",
    );
  }
  return order;
};

const asQuantity = (value: number | string) => {
  const quantity = Number(String(value));
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Medusa 訂單或履約包含不正確的商品數量。",
    );
  }
  return quantity;
};

const shipmentItems = (fulfillment: FulfillmentSnapshot) =>
  (fulfillment.items || []).map((item) => ({
    id: item.line_item_id,
    quantity: asQuantity(item.quantity),
  }));

const remainingItems = (
  order: OrderFulfillmentSnapshot,
  fulfillments: FulfillmentSnapshot[],
) => {
  const covered = new Map<string, number>();
  for (const fulfillment of fulfillments) {
    for (const item of fulfillment.items || []) {
      covered.set(
        item.line_item_id,
        (covered.get(item.line_item_id) || 0) + asQuantity(item.quantity),
      );
    }
  }

  return (order.items || [])
    .map((item) => ({
      id: item.id,
      quantity: Math.max(
        0,
        asQuantity(item.quantity) - (covered.get(item.id) || 0),
      ),
    }))
    .filter((item) => item.quantity > 0);
};

export const isMedusaOrderFullyShipped = (order: OrderFulfillmentSnapshot) => {
  if (!(order.items || []).length) return false;
  const shipped = (order.fulfillments || []).filter(
    (fulfillment) => !fulfillment.canceled_at && fulfillment.shipped_at,
  );
  return remainingItems(order, shipped).length === 0;
};

export const decideMedusaShipmentAction = (order: OrderFulfillmentSnapshot) => {
  if (!(order.items || []).length) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Medusa 訂單沒有可出貨的商品。",
    );
  }
  const activeFulfillments = (order.fulfillments || []).filter(
    (fulfillment) => !fulfillment.canceled_at,
  );
  const unshippedFulfillments = activeFulfillments.filter(
    (fulfillment) => !fulfillment.shipped_at,
  );
  const items = remainingItems(order, activeFulfillments);

  if (isMedusaOrderFullyShipped(order)) {
    return {
      type: "already_shipped" as const,
      fulfillment_ids: activeFulfillments
        .filter((fulfillment) => fulfillment.shipped_at)
        .map((fulfillment) => fulfillment.id),
    };
  }
  if (unshippedFulfillments.length && items.length) {
    return {
      type: "ship_existing_and_create_remaining" as const,
      fulfillment_ids: unshippedFulfillments.map(
        (fulfillment) => fulfillment.id,
      ),
      items,
    };
  }
  if (unshippedFulfillments.length) {
    return {
      type: "ship_existing" as const,
      fulfillment_ids: unshippedFulfillments.map(
        (fulfillment) => fulfillment.id,
      ),
    };
  }
  return {
    type: "create_and_ship" as const,
    items,
  };
};

export const shipMedusaFulfillment = async ({
  container,
  orderId,
  fulfillmentId,
  createdBy,
}: {
  container: MedusaContainer;
  orderId: string;
  fulfillmentId: string;
  createdBy?: string | null;
}) => {
  const order = await readOrderShipment(container, orderId);
  const fulfillment = (order.fulfillments || []).find(
    (item) => item.id === fulfillmentId,
  );
  if (!fulfillment) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "找不到要標記出貨的 Medusa 履約紀錄。",
    );
  }
  if (fulfillment.canceled_at) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "已取消的 Medusa 履約紀錄不能標記出貨。",
    );
  }
  if (fulfillment.shipped_at) {
    return {
      action: "already_shipped" as const,
      fulfillment_id: fulfillment.id,
    };
  }

  const items = shipmentItems(fulfillment);
  if (!items.length) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Medusa 履約紀錄沒有可出貨的商品。",
    );
  }

  try {
    await createOrderShipmentWorkflow(container).run({
      input: {
        order_id: orderId,
        fulfillment_id: fulfillment.id,
        items,
        labels: [],
        no_notification: true,
        created_by: createdBy || undefined,
      },
    });
  } catch (error) {
    const refreshed = await readOrderShipment(container, orderId);
    const refreshedFulfillment = (refreshed.fulfillments || []).find(
      (item) => item.id === fulfillment.id,
    );
    if (!refreshedFulfillment?.shipped_at) {
      throw error;
    }
  }

  return {
    action: "shipment_created" as const,
    fulfillment_id: fulfillment.id,
  };
};

export const ensureMedusaOrderShipped = async ({
  container,
  orderId,
  createdBy,
}: {
  container: MedusaContainer;
  orderId: string;
  createdBy?: string | null;
}) => {
  const order = await readOrderShipment(container, orderId);
  const action = decideMedusaShipmentAction(order);
  const results: Array<Awaited<ReturnType<typeof shipMedusaFulfillment>>> = [];

  if (
    action.type === "ship_existing" ||
    action.type === "ship_existing_and_create_remaining"
  ) {
    for (const fulfillmentId of action.fulfillment_ids) {
      results.push(
        await shipMedusaFulfillment({
          container,
          orderId,
          fulfillmentId,
          createdBy,
        }),
      );
    }
  }

  if (action.type === "already_shipped") {
    return action.fulfillment_ids.map((fulfillmentId) => ({
      action: "already_shipped" as const,
      fulfillment_id: fulfillmentId,
    }));
  }

  if (
    action.type === "create_and_ship" ||
    action.type === "ship_existing_and_create_remaining"
  ) {
    if (!action.items.length) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Medusa 訂單沒有可建立履約的商品。",
      );
    }
    const { result: fulfillment } = await createOrderFulfillmentWorkflow(
      container,
    ).run({
      input: {
        order_id: orderId,
        items: action.items,
        no_notification: true,
      },
    });
    results.push(
      await shipMedusaFulfillment({
        container,
        orderId,
        fulfillmentId: fulfillment.id,
        createdBy,
      }),
    );
  }

  const refreshed = await readOrderShipment(container, orderId);
  if (!isMedusaOrderFullyShipped(refreshed)) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Medusa 訂單仍有未完成出貨的商品，案件不會標記為已出貨。",
    );
  }
  return results;
};

export const syncCheckoutCaseShippedFromMedusa = async ({
  container,
  orderId,
  fulfillmentId,
}: {
  container: MedusaContainer;
  orderId: string;
  fulfillmentId: string;
}) => {
  const service: CheckoutCaseModuleService =
    container.resolve(CHECKOUT_CASE_MODULE);
  const checkoutCaseCandidate = (
    await service.listCheckoutCases({ order_id: orderId })
  )[0];
  if (!checkoutCaseCandidate) {
    return;
  }
  const order = await readOrderShipment(container, orderId);
  if (!isMedusaOrderFullyShipped(order)) {
    return {
      updated: false as const,
      reason: "partial_fulfillment" as const,
    };
  }
  return withLockedCheckoutCase({
    container,
    service,
    checkoutCaseId: checkoutCaseCandidate.id,
    job: async (checkoutCase) => {
      if (
        checkoutCase.status === "shipped" ||
        checkoutCase.status === "completed"
      ) {
        return;
      }
      if (
        !isCheckoutCaseTransitionAllowed(
          checkoutCase.status as CheckoutCaseStatus,
          "shipped",
        )
      ) {
        return {
          updated: false as const,
          reason: "state_transition_not_allowed" as const,
        };
      }

      await service.updateCheckoutCases({
        id: checkoutCase.id,
        status: "shipped",
      });
      await service.createCheckoutCaseEvents({
        checkout_case_id: checkoutCase.id,
        actor_type: "system",
        actor_id: null,
        event_type: "medusa_fulfillment_shipped",
        payload: {
          order_id: orderId,
          fulfillment_id: fulfillmentId,
        },
      });
      return { updated: true as const };
    },
  });
};
