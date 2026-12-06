import { MedusaService } from "@medusajs/framework/utils";
import CheckoutCase from "./models/checkout-case";
import CheckoutCaseEvent from "./models/checkout-case-event";

class CheckoutCaseModuleService extends MedusaService({
  CheckoutCase,
  CheckoutCaseEvent,
}) {}

export default CheckoutCaseModuleService;
