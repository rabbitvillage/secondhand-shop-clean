import { decideMedusaPaymentSyncAction } from "../medusa-payment-sync";

describe("Medusa payment synchronization", () => {
  it("does nothing when the collection is already completed", () => {
    expect(
      decideMedusaPaymentSyncAction({
        id: "pay_col_01",
        status: "completed",
        payments: [{ id: "pay_01", captured_at: "2026-07-19T00:00:00Z" }],
      }),
    ).toEqual({
      type: "already_synced",
      payment_collection_id: "pay_col_01",
      payment_id: "pay_01",
    });
  });

  it("captures an existing authorized payment", () => {
    expect(
      decideMedusaPaymentSyncAction({
        id: "pay_col_01",
        status: "authorized",
        payments: [{ id: "pay_01", captured_at: null }],
      }),
    ).toEqual({
      type: "capture_payment",
      payment_collection_id: "pay_col_01",
      payment_id: "pay_01",
    });
  });

  it("creates and captures a system payment for a not-paid collection", () => {
    expect(
      decideMedusaPaymentSyncAction({
        id: "pay_col_01",
        status: "not_paid",
        payments: [],
      }),
    ).toEqual({
      type: "mark_collection_paid",
      payment_collection_id: "pay_col_01",
      payment_id: null,
    });
  });

  it("rejects an inconsistent collection instead of guessing payment success", () => {
    expect(() =>
      decideMedusaPaymentSyncAction({
        id: "pay_col_01",
        status: "authorized",
        payments: [],
      }),
    ).toThrow("沒有可入帳的付款紀錄");
  });

  it("does not attempt to capture a canceled payment", () => {
    expect(() =>
      decideMedusaPaymentSyncAction({
        id: "pay_col_01",
        status: "authorized",
        payments: [
          {
            id: "pay_01",
            captured_at: null,
            canceled_at: "2026-07-19T00:00:00Z",
          },
        ],
      }),
    ).toThrow("沒有可入帳的付款紀錄");
  });
});
