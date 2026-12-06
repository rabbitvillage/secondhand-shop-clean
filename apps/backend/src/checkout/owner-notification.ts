import { getTelegramOwnerChatId, sendTelegramMessage } from "./telegram";

/**
 * 店主推播：把「賣家需要知道的時刻」主動送進 Telegram。
 *
 * 設計原則：
 * 1. 推播永遠不可以反過來弄壞主流程——訂單建立、付款候選寫入
 *    必須在 Telegram 掛掉時照樣成功，所以這裡吞掉所有錯誤並回報結果。
 * 2. 只推店主聊天室；買家訊息維持各路由原本的邏輯。
 */

type OwnerChatIdGetter = () => string | null | undefined;
type TelegramSender = (chatId: string, text: string) => Promise<unknown>;

export type OwnerNotifyResult = {
  delivered: boolean;
  reason?: "not_configured" | "send_failed";
};

export const notifyOwnerSafely = async ({
  text,
  chatIdGetter = getTelegramOwnerChatId,
  sender = sendTelegramMessage,
}: {
  text: string;
  chatIdGetter?: OwnerChatIdGetter;
  sender?: TelegramSender;
}): Promise<OwnerNotifyResult> => {
  const chatId = chatIdGetter();
  if (!chatId) {
    return { delivered: false, reason: "not_configured" };
  }
  try {
    await sender(String(chatId), text);
    return { delivered: true };
  } catch {
    return { delivered: false, reason: "send_failed" };
  }
};

/** 訂單成立（案件綁定正式訂單）時給店主的推播內容。 */
export const buildOrderCreatedOwnerNotice = (orderCard: string) =>
  ["📦 新訂單成立", orderCard].join("\n");

/** 買家送出 USDT 交易雜湊時給店主的推播內容。 */
export const buildUsdtClaimOwnerNotice = ({
  orderCard,
  txHash,
}: {
  orderCard: string;
  txHash: string;
}) =>
  [
    "🔍 USDT 付款候選待核對",
    `買家提交交易雜湊：${txHash}`,
    "這只是買家宣稱，鏈上核對通過前不可放款、不可出貨。",
    orderCard,
  ].join("\n");
