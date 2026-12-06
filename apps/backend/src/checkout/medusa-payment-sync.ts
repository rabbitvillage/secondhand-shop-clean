import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  capturePaymentWorkflow,
  markPaymentCollectionAsPaid,
} from "@medusajs/medusa/core-flows";

type PaymentSnapshot = {
  id: string;
  captured_at?: string | Date | null;
  canceled_at?: string | Date | null;
};

type PaymentCollectionSnapshot = {
  id: string;
  status: string;
  payments?: PaymentSnapshot[] | null;
};

type OrderPaymentSnapshot = {
  id: string;
  payment_collections?: PaymentCollectionSnapshot[] | null;
};

export type MedusaPaymentSyncAction =
  | {
      type: "already_synced";
      payment_collection_id: string;
      payment_id: string | null;
    }
  | {
      type: "capture_payment";
      payment_collection_id: string;
      payment_id: string;
    }
  | {
      type: "mark_collection_paid";
      payment_collection_id: string;
      payment_id: null;
    };

export const decideMedusaPaymentSyncAction = (
  paymentCollection: PaymentCollectionSnapshot,
): MedusaPaymentSyncAction => {
  const payments = paymentCollection.payments || [];
  const capturedPayment = payments.find((payment) => payment.captured_at);
  if (paymentCollection.status === "completed" || capturedPayment) {
    return {
      type: "already_synced",
      payment_collection_id: paymentCollection.id,
      payment_id: capturedPayment?.id || null,
    };
  }

  const authorizedPayment = payments.find((payment) => !payment.canceled_at);
  if (authorizedPayment) {
    return {
      type: "capture_payment",
      payment_collection_id: paymentCollection.id,
      payment_id: authorizedPayment.id,
    };
  }

  if (paymentCollection.status === "not_paid") {
    return {
      type: "mark_collection_paid",
      payment_collection_id: paymentCollection.id,
      payment_id: null,
    };
  }

  throw new MedusaError(
    MedusaError.Types.UNEXPECTED_STATE,
    `訂單付款集合 ${paymentCollection.id} 的狀態為 ${paymentCollection.status}，但沒有可入帳的付款紀錄。`,
  );
};

export const syncMedusaOrderPayment = async ({
  container,
  orderId,
  capturedBy,
}: {
  container: MedusaContainer;
  orderId: string;
  capturedBy?: string | null;
}) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as {
    graph: (input: Record<string, unknown>) => Promise<{ data: unknown[] }>;
  };
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "payment_collections.id",
      "payment_collections.status",
      "payment_collections.payments.id",
      "payment_collections.payments.captured_at",
      "payment_collections.payments.canceled_at",
    ],
    filters: { id: orderId },
  });
  const order = data[0] as OrderPaymentSnapshot | undefined;
  if (!order) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "找不到要回寫付款狀態的 Medusa 訂單。",
    );
  }

  const paymentCollection = order.payment_collections?.[0];
  if (!paymentCollection) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Medusa 訂單 ${orderId} 沒有付款集合，無法確認收款。`,
    );
  }

  const action = decideMedusaPaymentSyncAction(paymentCollection);
  if (action.type === "already_synced") {
    return action;
  }

  if (action.type === "capture_payment") {
    await capturePaymentWorkflow(container).run({
      input: {
        payment_id: action.payment_id,
        captured_by: capturedBy || undefined,
      },
    });
    return action;
  }

  const { result } = await markPaymentCollectionAsPaid(container).run({
    input: {
      order_id: orderId,
      payment_collection_id: action.payment_collection_id,
      captured_by: capturedBy || undefined,
    },
  });
  return {
    ...action,
    payment_id: result?.id || null,
  };
};
