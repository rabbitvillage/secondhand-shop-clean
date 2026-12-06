import { MedusaError } from "@medusajs/framework/utils";

type OrderLinkOrder = {
  id: string;
  customer_id?: string | null;
  cart_id?: string | null;
};

type OrderLinkCheckoutCase = {
  id: string;
  customer_id: string;
  cart_id: string;
  order_id?: string | null;
};

export const getOrderLinkLockKeys = (cartId: string, orderId: string) =>
  [`checkout-cart:${cartId}`, `checkout-order:${orderId}`].sort();

export const findConflictingCheckoutCaseId = (
  checkoutCaseId: string,
  candidates: Array<{ id: string }>,
) =>
  candidates.find((candidate) => candidate.id !== checkoutCaseId)?.id || null;

export const assertOrderCanBeLinked = ({
  order,
  checkoutCase,
  customerId,
  cartId,
  conflictingCheckoutCaseId,
}: {
  order: OrderLinkOrder;
  checkoutCase: OrderLinkCheckoutCase;
  customerId: string;
  cartId: string;
  conflictingCheckoutCaseId?: string | null;
}) => {
  if (
    order.customer_id !== customerId ||
    order.cart_id !== cartId ||
    checkoutCase.customer_id !== customerId ||
    checkoutCase.cart_id !== cartId
  ) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "找不到由此保留清單建立的會員訂單。",
    );
  }

  if (checkoutCase.order_id && checkoutCase.order_id !== order.id) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "此結帳案件已連結其他正式訂單，不能改綁。",
    );
  }

  if (
    conflictingCheckoutCaseId &&
    conflictingCheckoutCaseId !== checkoutCase.id
  ) {
    throw new MedusaError(
      MedusaError.Types.DUPLICATE_ERROR,
      "此正式訂單已連結其他結帳案件。",
    );
  }
};
