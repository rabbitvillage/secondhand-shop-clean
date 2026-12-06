import crypto from "node:crypto";
import { MedusaError } from "@medusajs/framework/utils";

type TelegramResponse<T> = {
  ok: boolean;
  result?: T;
  description?: string;
};

type TelegramMessageResult = {
  message_id: number;
};

const getTelegramConfig = () => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const ownerChatId = process.env.TELEGRAM_OWNER_CHAT_ID;
  const configuredOwnerUserId = process.env.TELEGRAM_OWNER_USER_ID;
  const username = process.env.TELEGRAM_BOT_USERNAME;
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const ownerUserId =
    configuredOwnerUserId?.trim() ||
    (/^[1-9]\d*$/.test(ownerChatId || "") ? ownerChatId : undefined);

  return {
    token,
    ownerChatId,
    ownerUserId,
    username,
    webhookSecret,
    enabled: Boolean(token && ownerChatId && username && webhookSecret),
  };
};

export const getTelegramBotLink = (startToken: string) => {
  const { username } = getTelegramConfig();
  return username
    ? `https://t.me/${username.replace(/^@/, "")}?start=${startToken}`
    : null;
};

export const getTelegramOwnerChatId = () =>
  getTelegramConfig().ownerChatId || null;

export const getTelegramStartTokenLockKey = (tokenHash: string) =>
  `telegram-start-token:${tokenHash}`;

export const decideTelegramStartTokenConsumption = ({
  storedTokenHash,
  requestedTokenHash,
  telegramUserId,
  senderId,
}: {
  storedTokenHash?: string | null;
  requestedTokenHash: string;
  telegramUserId?: string | null;
  senderId: string | number;
}) => {
  if (storedTokenHash !== requestedTokenHash) {
    return "invalid" as const;
  }
  if (telegramUserId && telegramUserId !== String(senderId)) {
    return "bound_to_other_user" as const;
  }
  return "allowed" as const;
};

export const isTelegramOwnerUser = (senderId: unknown) => {
  const ownerUserId = getTelegramConfig().ownerUserId;
  return Boolean(
    ownerUserId &&
    (typeof senderId === "string" || typeof senderId === "number") &&
    String(senderId) === ownerUserId,
  );
};

export const canTelegramUserReadCheckoutCase = ({
  senderId,
  chatId,
  telegramUserId,
  telegramChatId,
  owner,
}: {
  senderId: string | number | undefined;
  chatId: string | number;
  telegramUserId?: string | null;
  telegramChatId?: string | null;
  owner: boolean;
}) =>
  owner ||
  Boolean(
    telegramUserId &&
    telegramChatId &&
    senderId !== undefined &&
    String(senderId) === telegramUserId &&
    String(chatId) === telegramChatId,
  );

export const isTelegramWebhookSecretValid = (value: unknown) => {
  const expected = getTelegramConfig().webhookSecret;
  if (!expected || typeof value !== "string") return false;

  const actualBuffer = Buffer.from(value);
  const expectedBuffer = Buffer.from(expected);
  return (
    actualBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(actualBuffer, expectedBuffer)
  );
};

export const sendTelegramMessage = async (
  chatId: string,
  text: string,
  options?: {
    replyToMessageId?: number;
    replyMarkup?: Record<string, unknown>;
  },
) => {
  const { token } = getTelegramConfig();
  if (!token) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Telegram Bot 尚未完成設定。",
    );
  }

  const response = await fetch(
    `https://api.telegram.org/bot${token}/sendMessage`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        reply_to_message_id: options?.replyToMessageId,
        reply_markup: options?.replyMarkup,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(10_000),
    },
  );
  const body = (await response.json()) as TelegramResponse<TelegramMessageResult>;

  if (!response.ok || !body.ok || !body.result) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Telegram 訊息傳送失敗：${body.description || response.status}`,
    );
  }

  return body.result;
};
