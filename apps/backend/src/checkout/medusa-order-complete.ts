import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { completeOrderWorkflow } from "@medusajs/medusa/core-flows";

/**
 * 把 Medusa 正式訂單標記為已完成（completed）。
 *
 * 目前由 Telegram 的 /done 指令觸發；未來接上物流端狀態回報時，
 * 物流回呼可以直接改呼叫這個函式，觸發來源可替換、核心機制不變。
 */

type CompleteOrderWorkflowFactory = (container: MedusaContainer) => {
  run(input: { input: { orderIds: string[] } }): Promise<unknown>;
};

type OrderCompletedChecker = (
  container: MedusaContainer,
  orderId: string,
) => Promise<boolean>;

export const isMedusaOrderCompleted: OrderCompletedChecker = async (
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
  return order?.status === "completed";
};

export const completeMedusaOrder = async ({
  container,
  orderId,
  workflowFactory = completeOrderWorkflow,
  orderCompletedChecker = isMedusaOrderCompleted,
}: {
  container: MedusaContainer;
  orderId: string;
  workflowFactory?: CompleteOrderWorkflowFactory;
  orderCompletedChecker?: OrderCompletedChecker;
}) => {
  try {
    await workflowFactory(container).run({
      input: { orderIds: [orderId] },
    });
  } catch (error) {
    let alreadyCompleted = false;
    try {
      alreadyCompleted = await orderCompletedChecker(container, orderId);
    } catch {
      // 若補救查詢也失敗，保留原本的工作流程錯誤。
    }
    if (!alreadyCompleted) {
      throw error;
    }
  }
};
