import type {
  ILockingModule,
  MedusaContainer,
} from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";

type CheckoutCaseRetriever<TCheckoutCase> = {
  retrieveCheckoutCase(id: string): Promise<TCheckoutCase>;
};

export const getCheckoutCaseLockKey = (checkoutCaseId: string) =>
  `checkout-case:${checkoutCaseId}`;

export const getCheckoutCaseLockKeys = (
  checkoutCaseId: string,
  additionalKeys: string[] = [],
) => [getCheckoutCaseLockKey(checkoutCaseId), ...additionalKeys].sort();

export const withLockedCheckoutCase = async <TCheckoutCase, TResult>({
  container,
  service,
  checkoutCaseId,
  additionalKeys,
  job,
}: {
  container: MedusaContainer;
  service: CheckoutCaseRetriever<TCheckoutCase>;
  checkoutCaseId: string;
  additionalKeys?: string[];
  job: (checkoutCase: TCheckoutCase) => Promise<TResult>;
}) => {
  const lockingService = container.resolve(Modules.LOCKING) as ILockingModule;

  return lockingService.execute(
    getCheckoutCaseLockKeys(checkoutCaseId, additionalKeys),
    async () => job(await service.retrieveCheckoutCase(checkoutCaseId)),
  );
};
