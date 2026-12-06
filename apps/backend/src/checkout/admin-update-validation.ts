import { MedusaError } from "@medusajs/framework/utils";
import {
  checkoutCaseStatuses,
  type CheckoutCaseStatus,
} from "../modules/checkout-case/types";

export type ValidatedCheckoutCaseAdminUpdate = {
  status?: CheckoutCaseStatus;
  shipping_amount?: number | null;
  shipping_currency?: string | null;
  carrier?: string | null;
  tracking_number?: string | null;
};

const invalid = (message: string): never => {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message);
};

const normalizeNullableText = (
  value: unknown,
  label: string,
  maximumLength: number,
) => {
  if (value === null) return null;
  if (typeof value !== "string") {
    return invalid(`${label}格式不正確。`);
  }

  const normalized = value.trim();
  if (normalized.length > maximumLength) {
    invalid(`${label}不可超過 ${maximumLength} 個字。`);
  }
  return normalized || null;
};

export const validateCheckoutCaseAdminUpdate = (
  input: Record<string, unknown>,
): ValidatedCheckoutCaseAdminUpdate => {
  const output: ValidatedCheckoutCaseAdminUpdate = {};

  if (input.status !== undefined) {
    if (
      typeof input.status !== "string" ||
      !checkoutCaseStatuses.includes(input.status as CheckoutCaseStatus)
    ) {
      invalid("案件狀態不正確。");
    }
    output.status = input.status as CheckoutCaseStatus;
  }

  if (input.shipping_amount !== undefined) {
    if (input.shipping_amount === null) {
      output.shipping_amount = null;
    } else if (
      typeof input.shipping_amount !== "number" ||
      !Number.isFinite(input.shipping_amount) ||
      input.shipping_amount < 0
    ) {
      invalid("配送費必須是大於或等於零的有限數字。");
    } else {
      output.shipping_amount = input.shipping_amount;
    }
  }

  if (input.shipping_currency !== undefined) {
    const currency = normalizeNullableText(
      input.shipping_currency,
      "配送幣別",
      3,
    );
    if (currency !== null && !/^[a-zA-Z]{3}$/.test(currency)) {
      invalid("配送幣別必須是三碼英文字母。");
    }
    output.shipping_currency = currency?.toLowerCase() || null;
  }

  if (input.carrier !== undefined) {
    output.carrier = normalizeNullableText(input.carrier, "承運商", 100);
  }

  if (input.tracking_number !== undefined) {
    output.tracking_number = normalizeNullableText(
      input.tracking_number,
      "追蹤碼",
      200,
    );
  }

  return output;
};
