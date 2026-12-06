import { MedusaError } from "@medusajs/framework/utils";
import type {
  CheckoutCaseStatus,
  CheckoutPayerType,
} from "../modules/checkout-case/types";

const claimableStatuses = new Set<CheckoutCaseStatus>([
  "awaiting_payment",
  "payment_review",
]);

export const assertPaymentCandidateCanBeRecorded = (
  status: CheckoutCaseStatus,
) => {
  if (!claimableStatuses.has(status)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "此案件目前不能登記待人工審查的鏈上付款候選。",
    );
  }
};

export const getUsdtCheckoutCaseSelectionStatus = ({
  existingMode,
  existingPaymentSessionId,
  existingStatus,
  requestedPaymentSessionId,
}: {
  existingMode?: string | null;
  existingPaymentSessionId?: string | null;
  existingStatus?: CheckoutCaseStatus | null;
  requestedPaymentSessionId?: string | null;
}): CheckoutCaseStatus => {
  const samePaymentSession =
    existingMode === "usdt_trc20" &&
    Boolean(requestedPaymentSessionId) &&
    existingPaymentSessionId === requestedPaymentSessionId;

  if (
    samePaymentSession &&
    (existingStatus === "payment_review" || existingStatus === "paid")
  ) {
    return existingStatus;
  }
  return "awaiting_payment";
};

export const buildPaymentOwnershipReview = ({
  existingMetadata,
  transactionHash,
  payerType,
  payerName,
  requestedAt = new Date().toISOString(),
}: {
  existingMetadata?: Record<string, unknown> | null;
  transactionHash: string;
  payerType: CheckoutPayerType;
  payerName?: string | null;
  requestedAt?: string;
}) => {
  const metadata = existingMetadata || {};
  const previousCandidate =
    typeof metadata.candidate_tx_hash === "string"
      ? metadata.candidate_tx_hash
      : null;
  const normalizedPayerName = payerName?.trim() || null;

  return {
    metadata: {
      ...metadata,
      candidate_tx_hash: transactionHash,
      candidate_payer_type: payerType,
      candidate_payer_name: normalizedPayerName,
      ownership_review_required: true,
      ownership_review_requested_at: requestedAt,
      payment_claimed_at:
        typeof metadata.payment_claimed_at === "string"
          ? metadata.payment_claimed_at
          : requestedAt,
      payment_claim_state: "ownership_review_required",
      verification_message:
        "付款候選已記錄；在交易所有權可安全證明前，必須由管理員人工審查。",
      verification_retryable: false,
    },
    eventType:
      previousCandidate && previousCandidate !== transactionHash
        ? "payment_candidate_corrected"
        : "payment_ownership_review_required",
    eventPayload: {
      candidate_tx_hash: transactionHash,
      previous_candidate_tx_hash: previousCandidate,
      payer_type: payerType,
      payer_name: normalizedPayerName,
      ownership_review_required: true,
    },
  };
};
