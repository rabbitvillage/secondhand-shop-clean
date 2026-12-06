import { cancelMedusaOrder } from "../medusa-order-cancel";

describe("Medusa 訂單取消同步", () => {
  it("使用正式取消工作流程並傳入操作者", async () => {
    const run = jest.fn().mockResolvedValue({ result: undefined });
    const workflowFactory = jest.fn(() => ({ run }));
    const container = {} as never;

    await cancelMedusaOrder({
      container,
      orderId: "order_01",
      canceledBy: "owner_01",
      workflowFactory,
    });

    expect(workflowFactory).toHaveBeenCalledWith(container);
    expect(run).toHaveBeenCalledWith({
      input: {
        order_id: "order_01",
        canceled_by: "owner_01",
        no_notification: undefined,
      },
    });
  });

  it("正式取消失敗時向呼叫端拋出錯誤", async () => {
    const error = new Error("無法取消訂單");
    const workflowFactory = jest.fn(() => ({
      run: jest.fn().mockRejectedValue(error),
    }));
    const orderCanceledChecker = jest.fn().mockResolvedValue(false);

    await expect(
      cancelMedusaOrder({
        container: {} as never,
        orderId: "order_01",
        workflowFactory,
        orderCanceledChecker,
      }),
    ).rejects.toBe(error);
    expect(orderCanceledChecker).toHaveBeenCalledWith({}, "order_01");
  });

  it("正式取消已成功但案件寫入失敗後，重試可依訂單現況收斂", async () => {
    const workflowFactory = jest.fn(() => ({
      run: jest.fn().mockRejectedValue(new Error("訂單已取消")),
    }));
    const orderCanceledChecker = jest.fn().mockResolvedValue(true);

    await expect(
      cancelMedusaOrder({
        container: {} as never,
        orderId: "order_01",
        workflowFactory,
        orderCanceledChecker,
      }),
    ).resolves.toBeUndefined();
  });
});
