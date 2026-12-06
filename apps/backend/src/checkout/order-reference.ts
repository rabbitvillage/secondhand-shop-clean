import { MedusaError } from "@medusajs/framework/utils";
import type CheckoutCaseModuleService from "../modules/checkout-case/service";

export const formatPublicOrderReference = ({
  displayId,
  createdAt,
}: {
  displayId: number | string;
  createdAt: string | Date;
}) => {
  const date = new Date(createdAt).toISOString().slice(0, 10).replaceAll("-", "");
  const sequence = String(displayId).padStart(6, "0");

  return `SHOP-${date}-${sequence}`;
};

export type OrderQuery = {
  graph(input: {
    entity: string;
    fields: string[];
    filters: Record<string, unknown>;
  }): Promise<{ data: unknown[] }>;
};

type OrderRecord = {
  id: string;
  display_id: number | string;
  created_at: string | Date;
};

const publicOrderReferencePattern = /^SHOP-(\d{8})-(\d{6,})$/;

export const resolveCheckoutCaseReference = async ({
  service,
  query,
  reference,
}: {
  service: CheckoutCaseModuleService;
  query: OrderQuery;
  reference?: string;
}) => {
  const normalizedReference = reference?.trim().toUpperCase();
  if (!normalizedReference) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "缺少訂單編號或案件編號。",
    );
  }

  const publicReferenceMatch = normalizedReference.match(
    publicOrderReferencePattern,
  );
  if (!publicReferenceMatch) {
    return service.retrieveCheckoutCase(reference!.trim());
  }

  const displayId = Number(publicReferenceMatch[2]);
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "created_at"],
    filters: { display_id: displayId },
  });
  const order = (data as OrderRecord[]).find(
    (candidate) =>
      formatPublicOrderReference({
        displayId: candidate.display_id,
        createdAt: candidate.created_at,
      }) === normalizedReference,
  );

  if (!order) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `找不到訂單編號 ${normalizedReference}。`,
    );
  }

  const checkoutCase = (
    await service.listCheckoutCases({ order_id: order.id })
  )[0];
  if (!checkoutCase) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `訂單 ${normalizedReference} 尚未連結結帳案件。`,
    );
  }

  return checkoutCase;
};
