import type { MedusaContainer } from "@medusajs/framework/types";
import { completeMedusaOrder } from "../medusa-order-complete";

const container = {} as MedusaContainer;

describe("completeMedusaOrder", () => {
  it("以 orderIds 陣列呼叫完成訂單工作流程", async () => {
    const calls: unknown[] = [];
    await completeMedusaOrder({
      container,
      orderId: "order_1",
      workflowFactory: () => ({
        run: async (input) => {
          calls.push(input);
        },
      }),
      orderCompletedChecker: async () => false,
    });
    expect(calls).toEqual([{ input: { orderIds: ["order_1"] } }]);
  });

  it("工作流程失敗但訂單其實已完成時，視為冪等成功", async () => {
    await expect(
      completeMedusaOrder({
        container,
        orderId: "order_1",
        workflowFactory: () => ({
          run: async () => {
            throw new Error("already completed");
          },
        }),
        orderCompletedChecker: async () => true,
      }),
    ).resolves.toBeUndefined();
  });

  it("工作流程失敗且訂單未完成時，錯誤要往外拋", async () => {
    await expect(
      completeMedusaOrder({
        container,
        orderId: "order_1",
        workflowFactory: () => ({
          run: async () => {
            throw new Error("boom");
          },
        }),
        orderCompletedChecker: async () => false,
      }),
    ).rejects.toThrow("boom");
  });

  it("補救查詢也失敗時，保留原始工作流程錯誤", async () => {
    await expect(
      completeMedusaOrder({
        container,
        orderId: "order_1",
        workflowFactory: () => ({
          run: async () => {
            throw new Error("workflow failed");
          },
        }),
        orderCompletedChecker: async () => {
          throw new Error("query failed");
        },
      }),
    ).rejects.toThrow("workflow failed");
  });
});
