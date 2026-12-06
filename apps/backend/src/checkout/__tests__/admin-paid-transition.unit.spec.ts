import { syncAdminPaidTransition } from "../admin-paid-transition";

describe("管理員人工確認付款", () => {
  it("payment_review 依法改為 paid 前先同步 Medusa 訂單付款", async () => {
    const syncPayment = jest.fn(async () => ({
      type: "mark_collection_paid" as const,
      payment_collection_id: "paycol_01",
      payment_id: "pay_01",
    }));

    await expect(
      syncAdminPaidTransition({
        container: {} as never,
        currentStatus: "payment_review",
        nextStatus: "paid",
        orderId: "order_01",
        actorId: "user_owner",
        syncPayment,
      }),
    ).resolves.toMatchObject({
      type: "mark_collection_paid",
      payment_collection_id: "paycol_01",
    });
    expect(syncPayment).toHaveBeenCalledWith({
      container: {},
      orderId: "order_01",
      capturedBy: "user_owner",
    });
  });

  it("沒有正式訂單時不得把人工審查案件標記為已付款", async () => {
    const syncPayment = jest.fn();

    await expect(
      syncAdminPaidTransition({
        container: {} as never,
        currentStatus: "payment_review",
        nextStatus: "paid",
        orderId: null,
        actorId: "user_owner",
        syncPayment,
      }),
    ).rejects.toThrow("尚未連結正式訂單");
    expect(syncPayment).not.toHaveBeenCalled();
  });
});
