import { model } from "@medusajs/framework/utils";
import { checkoutActorTypes } from "../types";
import CheckoutCase from "./checkout-case";

const CheckoutCaseEvent = model.define("checkout_case_event", {
  id: model.id().primaryKey(),
  checkout_case: model.belongsTo(() => CheckoutCase, {
    mappedBy: "events",
  }),
  actor_type: model.enum([...checkoutActorTypes]),
  actor_id: model.text().nullable(),
  event_type: model.text(),
  payload: model.json().nullable(),
});

export default CheckoutCaseEvent;
