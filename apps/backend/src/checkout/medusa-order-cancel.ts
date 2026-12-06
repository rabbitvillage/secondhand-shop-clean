import type { MedusaContainer, OrderWorkflow } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows";

type CancelOrderWorkflowFactory = (container: MedusaContainer) => {
  run(input: {
    input: OrderWorkflow.CancelOrderWorkflowInput;
  }): Promise<unknown>;
};

type OrderCanceledChecker = (
  container: MedusaContainer,
  orderId: string,
) => Promise<boolean>;

export const isMedusaOrderCanceled: OrderCanceledChecker = async (
  container,
  orderId,
) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as {
    graph(input: Record<string, unknown>): Promise<{ data: unknown[] }>;
  };
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "status"],
    filters: { id: orderId },
  });
  const order = data[0] as { status?: string } | undefined;
  return order?.status === "canceled";
};

export const cancelMedusaOrder = async ({
  container,
  orderId,
  canceledBy,
  noNotification,
  workflowFactory = cancelOrderWorkflow,
  orderCanceledChecker = isMedusaOrderCanceled,
}: {
  container: MedusaContainer;
  orderId: string;
  canceledBy?: string | null;
  noNotification?: boolean;
  workflowFactory?: CancelOrderWorkflowFactory;
  orderCanceledChecker?: OrderCanceledChecker;
}) => {
  try {
    await workflowFactory(container).run({
      input: {
        order_id: orderId,
        canceled_by: canceledBy || undefined,
        no_notification: noNotification,
      },
    });
  } catch (error) {
    let alreadyCanceled = false;
    try {
      alreadyCanceled = await orderCanceledChecker(container, orderId);
    } catch {
      // Preserve the workflow error when the recovery query also fails.
    }
    if (!alreadyCanceled) {
      throw error;
    }
  }
};
