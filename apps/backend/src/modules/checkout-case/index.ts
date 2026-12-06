import { Module } from "@medusajs/framework/utils";
import CheckoutCaseModuleService from "./service";

export const CHECKOUT_CASE_MODULE = "checkout_case";

export default Module(CHECKOUT_CASE_MODULE, {
  service: CheckoutCaseModuleService,
});
