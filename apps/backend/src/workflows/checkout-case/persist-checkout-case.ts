import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { CHECKOUT_CASE_MODULE } from "../../modules/checkout-case";
import type CheckoutCaseModuleService from "../../modules/checkout-case/service";
import type { CheckoutActorType } from "../../modules/checkout-case/types";

type PersistCheckoutCaseInput = {
  checkout_case_id?: string;
  values: Record<string, unknown>;
  event: {
    actor_type: CheckoutActorType;
    actor_id: string | null;
    event_type: string;
    payload?: Record<string, unknown> | null;
  };
};

const persistCheckoutCaseStep = createStep(
  "persist-checkout-case",
  async (input: PersistCheckoutCaseInput, { container }) => {
    const service: CheckoutCaseModuleService = container.resolve(
      CHECKOUT_CASE_MODULE,
    );
    const checkoutCase = input.checkout_case_id
      ? await service.updateCheckoutCases({
          id: input.checkout_case_id,
          ...input.values,
        } as never)
      : await service.createCheckoutCases(input.values as never);

    await service.createCheckoutCaseEvents({
      checkout_case_id: checkoutCase.id,
      actor_type: input.event.actor_type,
      actor_id: input.event.actor_id,
      event_type: input.event.event_type,
      payload: input.event.payload || null,
    });

    return new StepResponse(checkoutCase);
  },
);

const persistCheckoutCaseWorkflow = createWorkflow(
  "persist-checkout-case",
  (input: PersistCheckoutCaseInput) => {
    const checkoutCase = persistCheckoutCaseStep(input);
    return new WorkflowResponse(checkoutCase);
  },
);

export default persistCheckoutCaseWorkflow;
