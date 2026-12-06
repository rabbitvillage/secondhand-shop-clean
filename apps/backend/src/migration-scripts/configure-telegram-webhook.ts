import { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";

export default async function configureTelegramWebhook({
  container,
}: {
  container: MedusaContainer;
}) {
  if (process.env.CONFIRM_TELEGRAM_WEBHOOK_CONFIGURATION !== "yes") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "設定 Telegram webhook 前，請設定 CONFIRM_TELEGRAM_WEBHOOK_CONFIGURATION=yes。",
    );
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const origin = process.env.SHOP_ORIGIN?.replace(/\/$/, "");
  if (!token || !secret || !origin) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "缺少 TELEGRAM_BOT_TOKEN、TELEGRAM_WEBHOOK_SECRET 或 SHOP_ORIGIN。",
    );
  }

  const response = await fetch(
    `https://api.telegram.org/bot${token}/setWebhook`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        url: `${origin}/hooks/telegram`,
        secret_token: secret,
        allowed_updates: ["message"],
        drop_pending_updates: false,
      }),
      signal: AbortSignal.timeout(10_000),
    },
  );
  const body = (await response.json()) as {
    ok?: boolean;
    description?: string;
  };
  if (!response.ok || !body.ok) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Telegram webhook 設定失敗：${body.description || response.status}`,
    );
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  logger.info(`Telegram webhook 已設定為 ${origin}/hooks/telegram。`);
}
