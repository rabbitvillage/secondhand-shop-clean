import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  buildUsdtClaimOwnerNotice,
  notifyOwnerSafely,
} from "../../../../../checkout/owner-notification";
import {
  formatOwnerOrderCard,
  loadOrderForCard,
  type OrderCardCase,
} from "../../../../../checkout/order-card";
import type { OrderQuery } from "../../../../../checkout/order-reference";
import {
  normalizeTransactionHash,
  publicCheckoutCase,
} from "../../../../../checkout/validation";
import { CHECKOUT_CASE_MODULE } from "../../../../../modules/checkout-case";
import type CheckoutCaseModuleService from "../../../../../modules/checkout-case/service";
import {
  checkoutPayerTypes,
  type CheckoutPayerType,
} from "../../../../../modules/checkout-case/types";
import claimUsdtPaymentWorkflow from "../../../../../workflows/checkout-case/claim-usdt-payment";

type ClaimPaymentBody = {
  tx_hash?: string;
  payer_type?: CheckoutPayerType;
  payer_name?: string;
};

export async function POST(
  req: AuthenticatedMedusaRequest<ClaimPaymentBody>,
  res: MedusaResponse,
) {
  const customerId = req.auth_context.actor_id;
  const service: CheckoutCaseModuleService = req.scope.resolve(
    CHECKOUT_CASE_MODULE,
  );
  const checkoutCase = await service.retrieveCheckoutCase(req.params.id);

  if (checkoutCase.customer_id !== customerId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "找不到此付款案件。",
    );
  }
  if (!checkoutCase.payment_session_id || checkoutCase.mode !== "usdt_trc20") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "此案件沒有可核對的 USDT-TRC20 付款工作階段。",
    );
  }

  const txHash = normalizeTransactionHash(req.body?.tx_hash);
  const payerType = req.body?.payer_type || checkoutCase.payer_type || "self";
  if (!checkoutPayerTypes.includes(payerType as CheckoutPayerType)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "付款人類型不正確。",
    );
  }

  const { result } = await claimUsdtPaymentWorkflow(req.scope).run({
    input: {
      checkout_case_id: checkoutCase.id,
      customer_id: customerId,
      tx_hash: txHash,
      payer_type: payerType as CheckoutPayerType,
      payer_name: req.body?.payer_name?.trim() || null,
      actor_type: "customer",
      actor_id: customerId,
    },
  });

  // 賣家推播：USDT 候選一送出就通知店主待核對；失敗不影響候選寫入。
  try {
    const claimedCase = result.checkout_case as unknown as OrderCardCase;
    const query = req.scope.resolve(
      ContainerRegistrationKeys.QUERY,
    ) as OrderQuery;
    const orderForCard = await loadOrderForCard({
      query,
      orderId: claimedCase.order_id,
    });
    await notifyOwnerSafely({
      text: buildUsdtClaimOwnerNotice({
        txHash,
        orderCard: formatOwnerOrderCard({
          checkoutCase: claimedCase,
          order: orderForCard,
        }),
      }),
    });
  } catch {
    // 推播失敗不可阻斷付款候選流程。
  }

  res.json({
    checkout_case: publicCheckoutCase(
      result.checkout_case,
    ),
    payment_confirmed: result.payment_confirmed,
  });
}
