import recheckTrc20Payments, {
  isRetryableTrc20Case,
} from "../recheck-trc20-payments";

describe("TRC20 人工付款審查背景邊界", () => {
  it("新候選與既有正式交易雜湊都不會進入背景自動核對", () => {
    expect(
      isRetryableTrc20Case({
        id: "case_candidate",
        payment_session_id: "payses_candidate",
        metadata: {
          candidate_tx_hash: "a".repeat(64),
          ownership_review_required: true,
        },
      }),
    ).toBe(false);
    expect(
      isRetryableTrc20Case({
        id: "case_legacy",
        payment_session_id: "payses_legacy",
        tx_hash: "b".repeat(64),
        metadata: { verification_retryable: true },
      }),
    ).toBe(false);
  });

  it("排程工作不解析付款模組、不授權付款，也不寫入案件", async () => {
    const container = {
      resolve: jest.fn(() => {
        throw new Error("人工審查期間不應解析任何服務。");
      }),
    };

    await expect(
      recheckTrc20Payments(container as never),
    ).resolves.toBeUndefined();
    expect(container.resolve).not.toHaveBeenCalled();
  });
});
