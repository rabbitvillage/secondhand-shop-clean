import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { CHECKOUT_CASE_MODULE } from "../../../../modules/checkout-case";
import type CheckoutCaseModuleService from "../../../../modules/checkout-case/service";
import type { CheckoutCaseStatus } from "../../../../modules/checkout-case/types";
import persistCheckoutCaseWorkflow from "../../../../workflows/checkout-case/persist-checkout-case";
import { syncAdminPaidTransition } from "../../../../checkout/admin-paid-transition";
import { ensureMedusaOrderShipped } from "../../../../checkout/medusa-fulfillment-sync";
import { assertCheckoutCaseTransition } from "../../../../checkout/status-transition";
import { validateCheckoutCaseAdminUpdate } from "../../../../checkout/admin-update-validation";
import { withLockedCheckoutCase } from "../../../../checkout/checkout-case-lock";
import { cancelMedusaOrder } from "../../../../checkout/medusa-order-cancel";
import { completeMedusaOrder } from "../../../../checkout/medusa-order-complete";

type UpdateCheckoutCaseBody = {
  status?: CheckoutCaseStatus;
  shipping_amount?: number | null;
  shipping_currency?: string | null;
  carrier?: string | null;
  tracking_number?: string | null;
};

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  const service: CheckoutCaseModuleService =
    req.scope.resolve(CHECKOUT_CASE_MODULE);
  const checkoutCase = await service.retrieveCheckoutCase(req.params.id, {
    relations: ["events"],
  });
  res.json({ checkout_case: checkoutCase });
}

export async function POST(
  req: AuthenticatedMedusaRequest<UpdateCheckoutCaseBody>,
  res: MedusaResponse,
) {
  const service: CheckoutCaseModuleService =
    req.scope.resolve(CHECKOUT_CASE_MODULE);
  const body = validateCheckoutCaseAdminUpdate(
    (req.body || {}) as Record<string, unknown>,
  );
  const updated = await withLockedCheckoutCase({
    container: req.scope,
    service,
    checkoutCaseId: req.params.id,
    job: async (checkoutCase) => {
      const statusChanged =
        Boolean(body.status) && checkoutCase.status !== body.status;
      if (body.status) {
        assertCheckoutCaseTransition(
          checkoutCase.status as CheckoutCaseStatus,
          body.status,
        );
      }
      await syncAdminPaidTransition({
        container: req.scope,
        currentStatus: checkoutCase.status as CheckoutCaseStatus,
        nextStatus: body.status,
        orderId: checkoutCase.order_id,
        actorId: req.auth_context.actor_id,
      });
      if (statusChanged && body.status === "shipped") {
        if (!checkoutCase.order_id) {
          throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            "此案件尚未連結正式訂單，不能標記出貨。",
          );
        }
        await ensureMedusaOrderShipped({
          container: req.scope,
          orderId: checkoutCase.order_id,
          createdBy: req.auth_context.actor_id,
        });
      }
      if (statusChanged && body.status === "completed") {
        if (!checkoutCase.order_id) {
          throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            "此案件尚未連結正式訂單，不能標記完成。",
          );
        }
        await completeMedusaOrder({
          container: req.scope,
          orderId: checkoutCase.order_id,
        });
      }
      if (
        statusChanged &&
        body.status === "canceled" &&
        checkoutCase.order_id
      ) {
        await cancelMedusaOrder({
          container: req.scope,
          orderId: checkoutCase.order_id,
          canceledBy: req.auth_context.actor_id,
        });
      }

      const { result } = await persistCheckoutCaseWorkflow(req.scope).run({
        input: {
          checkout_case_id: checkoutCase.id,
          values: {
            ...(body.status ? { status: body.status } : {}),
            ...(body.shipping_amount !== undefined
              ? { shipping_amount: body.shipping_amount }
              : {}),
            ...(body.shipping_currency !== undefined
              ? { shipping_currency: body.shipping_currency }
              : {}),
            ...(body.carrier !== undefined ? { carrier: body.carrier } : {}),
            ...(body.tracking_number !== undefined
              ? { tracking_number: body.tracking_number }
              : {}),
          },
          event: {
            actor_type: "owner",
            actor_id: req.auth_context.actor_id,
            event_type: "admin_updated",
            payload: body,
          },
        },
      });
      return result;
    },
  });

  res.json({ checkout_case: updated });
}
