import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { CHECKOUT_CASE_MODULE } from "../../../../modules/checkout-case";
import type CheckoutCaseModuleService from "../../../../modules/checkout-case/service";
import persistCheckoutCaseWorkflow from "../../../../workflows/checkout-case/persist-checkout-case";
import { formatPublicOrderReference } from "../../../../checkout/order-reference";
import { sendTelegramMessage } from "../../../../checkout/telegram";
import {
  buildOrderCreatedOwnerNotice,
  notifyOwnerSafely,
} from "../../../../checkout/owner-notification";
import {
  formatOwnerOrderCard,
  loadOrderForCard,
  type OrderCardCase,
} from "../../../../checkout/order-card";
import { syncMedusaOrderPayment } from "../../../../checkout/medusa-payment-sync";
import {
  assertOrderCanBeLinked,
  findConflictingCheckoutCaseId,
  getOrderLinkLockKeys,
} from "../../../../checkout/order-link";
import { withLockedCheckoutCase } from "../../../../checkout/checkout-case-lock";

type LinkOrderBody = {
  cart_id?: string;
  order_id?: string;
};

export async function POST(
  req: AuthenticatedMedusaRequest<LinkOrderBody>,
  res: MedusaResponse,
) {
  const customerId = req.auth_context.actor_id;
  const cartId = req.body?.cart_id?.trim();
  const orderId = req.body?.order_id?.trim();
  if (!cartId || !orderId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "缺少保留清單或訂單編號。",
    );
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "customer_id", "cart_id", "display_id", "created_at"],
    filters: { id: orderId },
  });
  const order = orders[0] as
    | {
        id: string;
        customer_id?: string | null;
        cart_id?: string | null;
        display_id: number | string;
        created_at: string | Date;
      }
    | undefined;
  if (!order || order.customer_id !== customerId) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "找不到此會員的訂單。");
  }

  const service: CheckoutCaseModuleService =
    req.scope.resolve(CHECKOUT_CASE_MODULE);
  const checkoutCaseCandidate = (
    await service.listCheckoutCases({
      cart_id: cartId,
      customer_id: customerId,
    })
  )[0];
  if (!checkoutCaseCandidate) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "找不到對應的結帳案件。",
    );
  }

  const linkResult = await withLockedCheckoutCase({
    container: req.scope,
    service,
    checkoutCaseId: checkoutCaseCandidate.id,
    additionalKeys: getOrderLinkLockKeys(cartId, orderId),
    job: async (checkoutCase) => {
      const orderConflicts = await service.listCheckoutCases({
        order_id: orderId,
      });
      assertOrderCanBeLinked({
        order,
        checkoutCase,
        customerId,
        cartId,
        conflictingCheckoutCaseId: findConflictingCheckoutCaseId(
          checkoutCase.id,
          orderConflicts,
        ),
      });

      const publicOrderReference = formatPublicOrderReference({
        displayId: order.display_id,
        createdAt: order.created_at,
      });
      const existingMetadata =
        (checkoutCase.metadata as Record<string, unknown> | null) || {};
      const alreadyLinked = checkoutCase.order_id === orderId;

      if (checkoutCase.status === "paid") {
        await syncMedusaOrderPayment({
          container: req.scope,
          orderId,
          capturedBy: "trc20-verifier",
        });
      }

      let updated = checkoutCase;
      if (
        !alreadyLinked ||
        existingMetadata.public_order_reference !== publicOrderReference
      ) {
        const persisted = await persistCheckoutCaseWorkflow(req.scope).run({
          input: {
            checkout_case_id: checkoutCase.id,
            values: {
              order_id: orderId,
              metadata: {
                ...existingMetadata,
                public_order_reference: publicOrderReference,
              },
            },
            event: {
              actor_type: "system",
              actor_id: null,
              event_type: alreadyLinked
                ? "order_reference_repaired"
                : "order_linked",
              payload: {
                order_id: orderId,
                public_order_reference: publicOrderReference,
              },
            },
          },
        });
        updated = persisted.result;
      }
      return {
        updated,
        alreadyLinked,
        publicOrderReference,
      };
    },
  });

  if (!linkResult.alreadyLinked && linkResult.updated.telegram_chat_id) {
    try {
      await sendTelegramMessage(
        linkResult.updated.telegram_chat_id,
        `訂單已成功建立。\n您的訂單編號：${linkResult.publicOrderReference}\n之後聯繫店主時請提供此編號。`,
      );
    } catch {
      // Order linking must still succeed if Telegram is temporarily unavailable.
    }
  }

  // 賣家推播：訂單成立就推完整訂單卡給店主，不限買家是否使用 Telegram。
  // 推播失敗（未設定或暫時不可用）不影響訂單建立。
  if (!linkResult.alreadyLinked) {
    try {
      const orderForCard = await loadOrderForCard({ query, orderId });
      await notifyOwnerSafely({
        text: buildOrderCreatedOwnerNotice(
          formatOwnerOrderCard({
            checkoutCase: linkResult.updated as unknown as OrderCardCase,
            order: orderForCard,
          }),
        ),
      });
    } catch {
      // 組卡或推播失敗都不可阻斷訂單流程。
    }
  }

  res.json({
    id: linkResult.updated.id,
    order_id: linkResult.updated.order_id,
    public_order_reference: linkResult.publicOrderReference,
  });
}
