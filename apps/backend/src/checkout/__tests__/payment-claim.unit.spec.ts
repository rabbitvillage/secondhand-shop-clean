import {
  assertPaymentCandidateCanBeRecorded,
  buildPaymentOwnershipReview,
  getUsdtCheckoutCaseSelectionStatus,
} from "../payment-claim";

describe("鏈上付款候選人工審查", () => {
  it.each(["awaiting_payment", "payment_review"] as const)(
    "允許狀態 %s 記錄或更正付款候選",
    (status) => {
      expect(() =>
        assertPaymentCandidateCanBeRecorded(status),
      ).not.toThrow();
    },
  );

  it.each(["paid", "shipped", "completed", "canceled"] as const)(
    "拒絕終態 %s 再記錄付款候選",
    (status) => {
      expect(() =>
        assertPaymentCandidateCanBeRecorded(status),
      ).toThrow("不能登記");
    },
  );

  it("更正無效候選時保留前值稽核，但不建立正式交易占用", () => {
    const review = buildPaymentOwnershipReview({
      existingMetadata: {
        candidate_tx_hash: "a".repeat(64),
        payment_claimed_at: "2026-07-23T01:00:00.000Z",
      },
      transactionHash: "b".repeat(64),
      payerType: "third_party",
      payerName: "  測試付款人  ",
      requestedAt: "2026-07-23T02:00:00.000Z",
    });

    expect(review.metadata).toMatchObject({
      candidate_tx_hash: "b".repeat(64),
      candidate_payer_type: "third_party",
      candidate_payer_name: "測試付款人",
      ownership_review_required: true,
      ownership_review_requested_at: "2026-07-23T02:00:00.000Z",
      payment_claimed_at: "2026-07-23T01:00:00.000Z",
      payment_claim_state: "ownership_review_required",
      verification_retryable: false,
    });
    expect(review.metadata).not.toHaveProperty("tx_hash");
    expect(review.eventType).toBe("payment_candidate_corrected");
    expect(review.eventPayload).toMatchObject({
      candidate_tx_hash: "b".repeat(64),
      previous_candidate_tx_hash: "a".repeat(64),
      ownership_review_required: true,
    });
  });

  it("同一付款工作階段重建案件時保留 payment_review，允許更正候選", () => {
    expect(
      getUsdtCheckoutCaseSelectionStatus({
        existingMode: "usdt_trc20",
        existingPaymentSessionId: "payses_01",
        existingStatus: "payment_review",
        requestedPaymentSessionId: "payses_01",
      }),
    ).toBe("payment_review");
    expect(
      getUsdtCheckoutCaseSelectionStatus({
        existingMode: "usdt_trc20",
        existingPaymentSessionId: "payses_old",
        existingStatus: "payment_review",
        requestedPaymentSessionId: "payses_new",
      }),
    ).toBe("awaiting_payment");
  });
});
