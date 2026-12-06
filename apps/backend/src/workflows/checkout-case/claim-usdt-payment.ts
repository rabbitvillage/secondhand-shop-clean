import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { MedusaError } from "@medusajs/framework/utils";
import {
  assertPaymentCandidateCanBeRecorded,
  buildPaymentOwnershipReview,
} from "../../checkout/payment-claim";
import { withLockedCheckoutCase } from "../../checkout/checkout-case-lock";
import { CHECKOUT_CASE_MODULE } from "../../modules/checkout-case";
import type CheckoutCaseModuleService from "../../modules/checkout-case/service";
import type {
  CheckoutActorType,
  CheckoutCaseStatus,
  CheckoutPayerType,
} from "../../modules/checkout-case/types";

export type ClaimUsdtPaymentInput = {
  checkout_case_id: string;
  customer_id: string;
  tx_hash: string;
  payer_type: CheckoutPayerType;
  payer_name?: string | null;
  actor_type?: CheckoutActorType;
  actor_id?: string | null;
};

type ClaimableCheckoutCase = {
  id: string;
  customer_id: string;
  mode: string;
  payment_session_id?: string | null;
  status: string;
  metadata?: Record<string, unknown> | null;
};

type CandidateRecorder = Pick<
  CheckoutCaseModuleService,
  "updateCheckoutCases" | "createCheckoutCaseEvents"
>;

type ClaimUsdtPaymentOutput = {
  checkout_case: Record<string, unknown>;
  payment_confirmed: false;
};

export const recordTrc20OwnershipReview = async ({
  service,
  checkoutCase,
  input,
  requestedAt,
}: {
  service: CandidateRecorder;
  checkoutCase: ClaimableCheckoutCase;
  input: ClaimUsdtPaymentInput;
  requestedAt?: string;
}): Promise<ClaimUsdtPaymentOutput> => {
  if (
    checkoutCase.customer_id !== input.customer_id ||
    checkoutCase.mode !== "usdt_trc20" ||
    !checkoutCase.payment_session_id
  ) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "找不到可核對的 USDT-TRC20 付款案件。",
    );
  }
  assertPaymentCandidateCanBeRecorded(
    checkoutCase.status as CheckoutCaseStatus,
  );

  const review = buildPaymentOwnershipReview({
    existingMetadata: checkoutCase.metadata,
    transactionHash: input.tx_hash,
    payerType: input.payer_type,
    payerName: input.payer_name,
    requestedAt,
  });
  const updated = await service.updateCheckoutCases({
    id: checkoutCase.id,
    status: "payment_review",
    metadata: review.metadata,
  });
  await service.createCheckoutCaseEvents({
    checkout_case_id: updated.id,
    actor_type: input.actor_type || "customer",
    actor_id: input.actor_id ?? input.customer_id,
    event_type: review.eventType,
    payload: review.eventPayload,
  });

  return {
    checkout_case: updated as unknown as Record<string, unknown>,
    payment_confirmed: false,
  };
};

const claimUsdtPaymentStep = createStep(
  "claim-usdt-payment",
  async (
    input: ClaimUsdtPaymentInput,
    { container },
  ): Promise<StepResponse<ClaimUsdtPaymentOutput>> => {
    const service: CheckoutCaseModuleService =
      container.resolve(CHECKOUT_CASE_MODULE);

    const result = await withLockedCheckoutCase({
      container,
      service,
      checkoutCaseId: input.checkout_case_id,
      job: async (checkoutCase) =>
        recordTrc20OwnershipReview({
          service,
          checkoutCase: checkoutCase as ClaimableCheckoutCase,
          input,
        }),
    });

    return new StepResponse(result);
  },
);

const claimUsdtPaymentWorkflow = createWorkflow(
  "claim-usdt-payment",
  (input: ClaimUsdtPaymentInput) => {
    const result = claimUsdtPaymentStep(input);
    return new WorkflowResponse(result);
  },
);

export default claimUsdtPaymentWorkflow;
