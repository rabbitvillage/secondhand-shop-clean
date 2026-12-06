import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  assertCheckoutProfile,
  createTelegramStartToken,
  hashTelegramStartToken,
  publicCheckoutCase,
} from "../../../checkout/validation";
import { getTelegramBotLink } from "../../../checkout/telegram";
import {
  assertUsdtAllowedForShipping,
  requiresManualShippingQuote,
} from "../../../checkout/shipping-config";
import { CHECKOUT_CASE_MODULE } from "../../../modules/checkout-case";
import type CheckoutCaseModuleService from "../../../modules/checkout-case/service";
import type {
  CheckoutCaseMode,
  CheckoutPayerType,
} from "../../../modules/checkout-case/types";
import {
  checkoutCaseModes,
  checkoutPayerTypes,
  type CheckoutCaseStatus,
} from "../../../modules/checkout-case/types";
import persistCheckoutCaseWorkflow from "../../../workflows/checkout-case/persist-checkout-case";
import { assertCheckoutCaseTransition } from "../../../checkout/status-transition";
import { getUsdtCheckoutCaseSelectionStatus } from "../../../checkout/payment-claim";

type CreateCheckoutCaseBody = {
  cart_id?: string;
  mode?: CheckoutCaseMode;
  payment_session_id?: string;
  payer_type?: CheckoutPayerType;
  payer_name?: string;
};

type CartSnapshot = {
  id: string;
  customer_id?: string | null;
  currency_code: string;
  total: number;
  email?: string | null;
  shipping_address?: { address_1?: string | null } | null;
  shipping_methods?: Array<{ name?: string | null }> | null;
  payment_collection?: {
    payment_sessions?: Array<{
      id: string;
      provider_id: string;
      data?: Record<string, unknown>;
    }>;
  } | null;
};

type CustomerSnapshot = {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
};

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  const customerId = req.auth_context.actor_id;
  const cartId =
    typeof req.query.cart_id === "string" ? req.query.cart_id : undefined;
  const orderId =
    typeof req.query.order_id === "string" ? req.query.order_id : undefined;
  const service: CheckoutCaseModuleService =
    req.scope.resolve(CHECKOUT_CASE_MODULE);
  const checkoutCases = await service.listCheckoutCases({
    customer_id: customerId,
    ...(cartId ? { cart_id: cartId } : {}),
    ...(orderId ? { order_id: orderId } : {}),
  });

  res.json({
    checkout_cases: checkoutCases.map((item) =>
      publicCheckoutCase(item as unknown as Record<string, unknown>),
    ),
  });
}

export async function POST(
  req: AuthenticatedMedusaRequest<CreateCheckoutCaseBody>,
  res: MedusaResponse,
) {
  const customerId = req.auth_context.actor_id;
  const body = req.body || {};
  const cartId = body.cart_id?.trim();
  const mode = body.mode || "telegram_assisted";

  if (!cartId) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "缺少保留清單編號。");
  }
  if (!checkoutCaseModes.includes(mode)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "不支援此結帳路徑。");
  }
  if (body.payer_type && !checkoutPayerTypes.includes(body.payer_type)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "付款人類型不正確。");
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const [{ data: carts }, { data: customers }] = await Promise.all([
    query.graph({
      entity: "cart",
      fields: [
        "id",
        "customer_id",
        "currency_code",
        "total",
        "email",
        "shipping_address.address_1",
        "shipping_methods.name",
        "payment_collection.payment_sessions.id",
        "payment_collection.payment_sessions.provider_id",
        "payment_collection.payment_sessions.data",
      ],
      filters: { id: cartId },
    }),
    query.graph({
      entity: "customer",
      fields: ["id", "first_name", "last_name", "email", "phone"],
      filters: { id: customerId },
    }),
  ]);
  const cart = carts[0] as CartSnapshot | undefined;
  const customer = customers[0] as CustomerSnapshot | undefined;

  if (!cart || !customer || cart.customer_id !== customerId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "找不到此會員的保留清單。",
    );
  }
  assertCheckoutProfile(customer);
  if (!cart.email?.trim() || !cart.shipping_address?.address_1?.trim()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "請先填寫完整的配送地址與聯絡信箱。",
    );
  }
  const needsManualShippingQuote = requiresManualShippingQuote(
    cart.shipping_methods,
  );
  if (mode === "usdt_trc20") {
    assertUsdtAllowedForShipping(cart.shipping_methods);
  }

  const paymentSession =
    mode === "usdt_trc20"
      ? cart.payment_collection?.payment_sessions?.find(
          (session) =>
            session.id === body.payment_session_id &&
            session.provider_id === "pp_usdt-trc20_trc20",
        )
      : undefined;

  if (mode === "usdt_trc20" && !paymentSession) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "請先建立有效的 USDT-TRC20 付款工作階段。",
    );
  }

  const service: CheckoutCaseModuleService =
    req.scope.resolve(CHECKOUT_CASE_MODULE);
  const existing = (await service.listCheckoutCases({ cart_id: cartId }))[0];
  const startToken =
    mode === "telegram_assisted" ? createTelegramStartToken() : null;
  const paymentData = paymentSession?.data || {};
  const nextStatus: CheckoutCaseStatus =
    mode === "telegram_assisted"
      ? needsManualShippingQuote
        ? "awaiting_shipping_quote"
        : "awaiting_telegram"
      : getUsdtCheckoutCaseSelectionStatus({
          existingMode: existing?.mode,
          existingPaymentSessionId: existing?.payment_session_id,
          existingStatus: existing?.status as CheckoutCaseStatus | undefined,
          requestedPaymentSessionId: paymentSession?.id,
        });
  if (existing) {
    assertCheckoutCaseTransition(
      existing.status as CheckoutCaseStatus,
      nextStatus,
    );
  }
  const metadata = {
    ...((existing?.metadata as Record<string, unknown> | null) || {}),
    assistance_requested_at:
      mode === "telegram_assisted" ? new Date().toISOString() : undefined,
    requires_manual_shipping_quote: needsManualShippingQuote,
  };
  const values = {
    customer_id: customerId,
    mode,
    status: nextStatus,
    currency_code: cart.currency_code,
    cart_total: cart.total,
    payment_session_id: paymentSession?.id || null,
    payer_type: body.payer_type || null,
    payer_name: body.payer_name?.trim() || null,
    usdt_amount:
      typeof paymentData.settlement_amount_usdt === "string"
        ? paymentData.settlement_amount_usdt
        : null,
    quote_rate:
      typeof paymentData.settlement_rate === "string"
        ? paymentData.settlement_rate
        : null,
    quote_expires_at:
      typeof paymentData.quote_expires_at === "string"
        ? new Date(paymentData.quote_expires_at)
        : null,
    telegram_start_token_hash: startToken
      ? hashTelegramStartToken(startToken)
      : null,
    metadata,
  };
  const { result: checkoutCase } = await persistCheckoutCaseWorkflow(
    req.scope,
  ).run({
    input: {
      checkout_case_id: existing?.id,
      values: {
        ...(!existing ? { cart_id: cartId } : {}),
        ...values,
      },
      event: {
        actor_type: "customer",
        actor_id: customerId,
        event_type:
          mode === "telegram_assisted"
            ? "telegram_assistance_requested"
            : "usdt_payment_selected",
        payload: {
          cart_id: cartId,
          payment_session_id: paymentSession?.id || null,
        },
      },
    },
  });

  res.status(existing ? 200 : 201).json({
    checkout_case: publicCheckoutCase(
      checkoutCase as unknown as Record<string, unknown>,
    ),
    telegram_bot_url: startToken ? getTelegramBotLink(startToken) : null,
  });
}
