import crypto from "node:crypto";
import { MedusaError } from "@medusajs/framework/utils";

export const hashTelegramStartToken = (token: string) =>
  crypto.createHash("sha256").update(token).digest("hex");

export const createTelegramStartToken = () =>
  crypto.randomBytes(24).toString("base64url");

export const normalizeTransactionHash = (value: unknown) => {
  const hash = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!/^[a-f0-9]{64}$/.test(hash)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "請輸入 64 碼十六進位交易雜湊。",
    );
  }
  return hash;
};

export const assertCheckoutProfile = (customer: {
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
}) => {
  const missing: string[] = [];
  if (!customer.first_name?.trim()) missing.push("名字");
  if (!customer.last_name?.trim()) missing.push("姓氏");
  if (!customer.email?.trim()) missing.push("電子信箱");
  if (!customer.phone?.trim()) missing.push("電話");

  if (missing.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `請先補齊會員資料：${missing.join("、")}。`,
    );
  }
};

export const publicCheckoutCase = <T extends Record<string, unknown>>(
  checkoutCase: T,
) => {
  const {
    telegram_start_token_hash: _telegramStartTokenHash,
    owner_message_id: _ownerMessageId,
    metadata: rawMetadata,
    ...safe
  } = checkoutCase;
  const metadata =
    rawMetadata && typeof rawMetadata === "object"
      ? (rawMetadata as Record<string, unknown>)
      : {};

  return {
    ...safe,
    metadata: {
      assistance_requested_at: metadata.assistance_requested_at,
      payment_claimed_at: metadata.payment_claimed_at,
      ownership_review_required: metadata.ownership_review_required,
      verification_message: metadata.verification_message,
    },
  };
};
