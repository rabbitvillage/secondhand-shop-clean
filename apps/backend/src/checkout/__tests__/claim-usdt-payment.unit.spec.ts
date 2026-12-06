import { recordTrc20OwnershipReview } from "../../workflows/checkout-case/claim-usdt-payment";

const candidateHash = "a".repeat(64);

const makeService = () => {
  const updateCheckoutCases = jest.fn(
    async (values: Record<string, unknown>) => ({
      ...values,
    }),
  );
  const createCheckoutCaseEvents = jest.fn(async () => ({}));
  return {
    updateCheckoutCases,
    createCheckoutCaseEvents,
  };
};

const makeCase = (id: string, customerId: string) => ({
  id,
  customer_id: customerId,
  mode: "usdt_trc20",
  payment_session_id: `payses_${id}`,
  status: "awaiting_payment",
  metadata: {},
});

describe("TRC20 付款候選封閉式登記", () => {
  it("攻擊案件的相同候選雜湊不會占用或阻塞真正案件", async () => {
    const attackerService = makeService();
    const legitimateService = makeService();

    const attackerResult = await recordTrc20OwnershipReview({
      service: attackerService as never,
      checkoutCase: makeCase("attacker", "cus_attacker"),
      input: {
        checkout_case_id: "attacker",
        customer_id: "cus_attacker",
        tx_hash: candidateHash,
        payer_type: "self",
        actor_type: "customer",
      },
      requestedAt: "2026-07-23T01:00:00.000Z",
    });
    const legitimateResult = await recordTrc20OwnershipReview({
      service: legitimateService as never,
      checkoutCase: makeCase("legitimate", "cus_legitimate"),
      input: {
        checkout_case_id: "legitimate",
        customer_id: "cus_legitimate",
        tx_hash: candidateHash,
        payer_type: "self",
        actor_type: "customer",
      },
      requestedAt: "2026-07-23T01:01:00.000Z",
    });

    expect(attackerResult.payment_confirmed).toBe(false);
    expect(legitimateResult.payment_confirmed).toBe(false);
    for (const service of [attackerService, legitimateService]) {
      const update = service.updateCheckoutCases.mock.calls[0][0];
      expect(update).toMatchObject({
        status: "payment_review",
        metadata: {
          candidate_tx_hash: candidateHash,
          ownership_review_required: true,
        },
      });
      expect(update).not.toHaveProperty("tx_hash");
      expect(update).not.toHaveProperty("sender_address");
    }
  });

  it("同一案件可把無效候選更正為新候選並留下事件前值", async () => {
    const service = makeService();
    const correctedHash = "b".repeat(64);

    await recordTrc20OwnershipReview({
      service: service as never,
      checkoutCase: {
        ...makeCase("corrected", "cus_01"),
        status: "payment_review",
        metadata: {
          candidate_tx_hash: candidateHash,
          ownership_review_required: true,
        },
      },
      input: {
        checkout_case_id: "corrected",
        customer_id: "cus_01",
        tx_hash: correctedHash,
        payer_type: "exchange",
        payer_name: "交易所帳戶",
        actor_type: "customer",
      },
      requestedAt: "2026-07-23T02:00:00.000Z",
    });

    expect(service.updateCheckoutCases).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "payment_review",
        metadata: expect.objectContaining({
          candidate_tx_hash: correctedHash,
          candidate_payer_type: "exchange",
          candidate_payer_name: "交易所帳戶",
          ownership_review_required: true,
        }),
      }),
    );
    expect(service.createCheckoutCaseEvents).toHaveBeenCalledWith(
      expect.objectContaining({
        event_type: "payment_candidate_corrected",
        payload: expect.objectContaining({
          candidate_tx_hash: correctedHash,
          previous_candidate_tx_hash: candidateHash,
          ownership_review_required: true,
        }),
      }),
    );
  });
});
