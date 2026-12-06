import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { CHECKOUT_CASE_MODULE } from "../../../modules/checkout-case";
import type CheckoutCaseModuleService from "../../../modules/checkout-case/service";

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  const service: CheckoutCaseModuleService = req.scope.resolve(
    CHECKOUT_CASE_MODULE,
  );
  const status =
    typeof req.query.status === "string" ? req.query.status : undefined;
  const checkoutCases = await service.listCheckoutCases(
    status ? { status: status as never } : {},
    {
      order: { updated_at: "DESC" },
      take: 100,
    },
  );

  res.json({ checkout_cases: checkoutCases });
}
