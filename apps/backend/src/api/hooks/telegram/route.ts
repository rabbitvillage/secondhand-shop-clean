import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  canTelegramUserReadCheckoutCase,
  decideTelegramStartTokenConsumption,
  getTelegramOwnerChatId,
  getTelegramStartTokenLockKey,
  isTelegramOwnerUser,
  isTelegramWebhookSecretValid,
  sendTelegramMessage,
} from "../../../checkout/telegram";
import { hashTelegramStartToken } from "../../../checkout/validation";
import { CHECKOUT_CASE_MODULE } from "../../../modules/checkout-case";
import type CheckoutCaseModuleService from "../../../modules/checkout-case/service";
import {
  resolveCheckoutCaseReference,
  type OrderQuery,
} from "../../../checkout/order-reference";
import { formatCheckoutQuoteSummary } from "../../../checkout/quote-summary";
import { syncMedusaOrderPayment } from "../../../checkout/medusa-payment-sync";
import { ensureMedusaOrderShipped } from "../../../checkout/medusa-fulfillment-sync";
import { assertCheckoutCaseTransition } from "../../../checkout/status-transition";
import type { CheckoutCaseStatus } from "../../../modules/checkout-case/types";
import { withLockedCheckoutCase } from "../../../checkout/checkout-case-lock";
import { cancelMedusaOrder } from "../../../checkout/medusa-order-cancel";
import { completeMedusaOrder } from "../../../checkout/medusa-order-complete";
import {
  PENDING_CASE_STATUSES,
  formatOwnerOrderCard,
  formatPendingCaseList,
  loadOrderForCard,
  type OrderCardCase,
} from "../../../checkout/order-card";

type TelegramUser = {
  id: number;
  username?: string;
  first_name?: string;
};

type TelegramMessage = {
  message_id: number;
  text?: string;
  chat: { id: number };
  from?: TelegramUser;
  reply_to_message?: TelegramMessage;
};

type TelegramUpdate = {
  update_id: number;
  message?: TelegramMessage;
};

type CheckoutCaseRecord = {
  id: string;
  cart_id: string;
  customer_id: string;
  order_id?: string | null;
  status: string;
  telegram_user_id?: string | null;
  telegram_chat_id?: string | null;
  telegram_username?: string | null;
  telegram_start_token_hash?: string | null;
  owner_message_id?: string | null;
  shipping_amount?: string | number | null;
  shipping_currency?: string | null;
  currency_code: string;
  cart_total: string | number;
  usdt_amount?: string | null;
  carrier?: string | null;
  tracking_number?: string | null;
  metadata?: Record<string, unknown> | null;
};

const getPublicOrderReference = (checkoutCase: CheckoutCaseRecord) => {
  const reference = checkoutCase.metadata?.public_order_reference;
  return typeof reference === "string" && reference ? reference : null;
};

const getHeader = (req: MedusaRequest, name: string) => {
  const value = req.headers[name];
  return Array.isArray(value) ? value[0] : value;
};

const findOne = async (
  service: CheckoutCaseModuleService,
  filters: Record<string, unknown>,
) => {
  const items = await service.listCheckoutCases(filters, {
    order: { updated_at: "DESC" },
    take: 1,
  });
  return items[0] as unknown as CheckoutCaseRecord | undefined;
};

const createEvent = async (
  service: CheckoutCaseModuleService,
  checkoutCaseId: string,
  actorType: "telegram_customer" | "owner" | "system",
  actorId: string | null,
  eventType: string,
  payload?: Record<string, unknown>,
) =>
  service.createCheckoutCaseEvents({
    checkout_case_id: checkoutCaseId,
    actor_type: actorType,
    actor_id: actorId,
    event_type: eventType,
    payload: payload || null,
  });

const notifyCustomer = async (
  checkoutCase: CheckoutCaseRecord,
  text: string,
) => {
  if (checkoutCase.telegram_chat_id) {
    await sendTelegramMessage(checkoutCase.telegram_chat_id, text);
  }
};

const handleStart = async (
  container: MedusaContainer,
  service: CheckoutCaseModuleService,
  message: TelegramMessage,
  token: string,
) => {
  const sender = message.from;
  if (!sender) return;

  const tokenHash = hashTelegramStartToken(token);
  const checkoutCaseCandidate = await findOne(service, {
    telegram_start_token_hash: tokenHash,
  });
  if (!checkoutCaseCandidate) {
    await sendTelegramMessage(
      String(message.chat.id),
      "這個連結無效或已經使用過，請回到商店重新取得協助連結。",
    );
    return;
  }

  const result = await withLockedCheckoutCase({
    container,
    service,
    checkoutCaseId: checkoutCaseCandidate.id,
    additionalKeys: [getTelegramStartTokenLockKey(tokenHash)],
    job: async (currentCheckoutCase) => {
      const checkoutCase = currentCheckoutCase as unknown as CheckoutCaseRecord;
      const consumption = decideTelegramStartTokenConsumption({
        storedTokenHash: checkoutCase.telegram_start_token_hash,
        requestedTokenHash: tokenHash,
        telegramUserId: checkoutCase.telegram_user_id,
        senderId: sender.id,
      });
      if (consumption === "invalid") {
        return { status: "invalid" as const };
      }
      if (consumption === "bound_to_other_user") {
        return { status: "bound_to_other_user" as const };
      }

      const requiresShippingQuote =
        checkoutCase.metadata?.requires_manual_shipping_quote === true;
      const publicOrderReference = getPublicOrderReference(checkoutCase);
      const customerCaseLabel = publicOrderReference
        ? `訂單 ${publicOrderReference}`
        : `案件 ${checkoutCase.id}`;
      const nextStatus: CheckoutCaseStatus = requiresShippingQuote
        ? "awaiting_shipping_quote"
        : "negotiating";
      assertCheckoutCaseTransition(
        checkoutCase.status as CheckoutCaseStatus,
        nextStatus,
      );
      const updated = (await service.updateCheckoutCases({
        id: checkoutCase.id,
        status: nextStatus,
        telegram_user_id: String(sender.id),
        telegram_chat_id: String(message.chat.id),
        telegram_username: sender.username || null,
        telegram_start_token_hash: null,
      })) as unknown as CheckoutCaseRecord;

      await createEvent(
        service,
        checkoutCase.id,
        "telegram_customer",
        String(sender.id),
        "telegram_account_bound",
        {
          telegram_message_id: message.message_id,
        },
      );
      return {
        status: "bound" as const,
        checkoutCase,
        updated,
        requiresShippingQuote,
        publicOrderReference,
        customerCaseLabel,
      };
    },
  });

  if (result.status === "invalid") {
    await sendTelegramMessage(
      String(message.chat.id),
      "這個連結無效或已經使用過，請回到商店重新取得協助連結。",
    );
    return;
  }
  if (result.status === "bound_to_other_user") {
    await sendTelegramMessage(
      String(message.chat.id),
      "這個案件已綁定其他 Telegram 帳號。",
    );
    return;
  }

  await sendTelegramMessage(
    String(message.chat.id),
    result.requiresShippingQuote
      ? `已連結${result.customerCaseLabel}。\n此訂單的國際運費需要另行報價，請提供配送細節，店主會在此確認運費與付款方式。`
      : `已連結${result.customerCaseLabel}。\n請直接說明希望確認的商品、配送地區或付款問題，店主會在此回覆。`,
  );

  const ownerChatId = getTelegramOwnerChatId();
  if (ownerChatId) {
    const ownerMessage = await sendTelegramMessage(
      ownerChatId,
      result.requiresShippingQuote
        ? `[${result.publicOrderReference ? `訂單 ${result.publicOrderReference}｜` : ""}案件 ${result.checkoutCase.id}]\n買家已連結 Telegram，等待國際運費報價。\n請使用 /setquote ${result.checkoutCase.id} 運費 usd，或回覆此訊息先確認配送細節。`
        : `[${result.publicOrderReference ? `訂單 ${result.publicOrderReference}｜` : ""}案件 ${result.checkoutCase.id}]\n買家已連結 Telegram，等待交易核對或配送商量。\n回覆此訊息即可回覆買家。`,
    );
    await service.updateCheckoutCases({
      id: result.updated.id,
      owner_message_id: String(ownerMessage.message_id),
    });
  }
};

const handleOwnerCommand = async (
  container: MedusaContainer,
  service: CheckoutCaseModuleService,
  query: OrderQuery,
  message: TelegramMessage,
  text: string,
) => {
  const [commandWithBot, caseId, ...args] = text.trim().split(/\s+/);
  const command = commandWithBot.split("@")[0].toLowerCase();

  if (command === "/help") {
    await sendTelegramMessage(
      String(message.chat.id),
      [
        "店主案件指令：",
        "/pending（列出所有待辦案件與下一步）",
        "/quote 訂單編號（完整訂單卡：商品、金額、收件、下一步）",
        "/setquote 訂單編號或案件編號 運費 幣種",
        "/paid 訂單編號或案件編號",
        "/ship 訂單編號或案件編號 承運商 追蹤碼",
        "/done 訂單編號或案件編號（買家收到貨後結案）",
        "/cancel 訂單編號或案件編號 原因",
        "每個指令完成後都會回覆最新訂單卡，不需要離開 Telegram 核對。",
      ].join("\n"),
    );
    return true;
  }
  if (command === "/pending") {
    const pendingCases = (await service.listCheckoutCases(
      { status: [...PENDING_CASE_STATUSES] },
      { order: { updated_at: "DESC" }, take: 50 },
    )) as unknown as OrderCardCase[];
    await sendTelegramMessage(
      String(message.chat.id),
      formatPendingCaseList(pendingCases),
    );
    return true;
  }
  if (!["/setquote", "/paid", "/ship", "/done", "/cancel"].includes(command)) {
    return false;
  }

  const checkoutCaseCandidate = (await resolveCheckoutCaseReference({
    service,
    query,
    reference: caseId,
  })) as unknown as CheckoutCaseRecord;
  const ownerId = String(message.from?.id || message.chat.id);

  const mutation = await withLockedCheckoutCase({
    container,
    service,
    checkoutCaseId: checkoutCaseCandidate.id,
    job: async (currentCheckoutCase) => {
      const checkoutCase = currentCheckoutCase as unknown as CheckoutCaseRecord;

      if (command === "/setquote") {
        const amount = args[0];
        const currency = args[1]?.toLowerCase();
        if (
          !amount ||
          !/^\d+(\.\d{1,6})?$/.test(amount) ||
          !currency ||
          !["twd", "cny", "usd"].includes(currency)
        ) {
          throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            "格式：/setquote 訂單編號或案件編號 運費 幣種；幣種只接受 twd、cny 或 usd。",
          );
        }
        assertCheckoutCaseTransition(
          checkoutCase.status as CheckoutCaseStatus,
          "awaiting_payment",
        );
        const updated = (await service.updateCheckoutCases({
          id: checkoutCase.id,
          shipping_amount: Number(amount),
          shipping_currency: currency,
          status: "awaiting_payment",
        })) as unknown as CheckoutCaseRecord;
        await createEvent(
          service,
          checkoutCase.id,
          "owner",
          ownerId,
          "shipping_quoted",
          {
            amount,
            currency,
          },
        );
        return {
          checkoutCase: updated,
          customerMessage: `案件 ${checkoutCase.id} 已確認配送費：${amount} ${currency.toUpperCase()}。請繼續在 Telegram 與店主確認付款方式。`,
        };
      }

      if (command === "/paid") {
        if (!checkoutCase.order_id) {
          throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            "此案件尚未連結正式訂單，不能確認收款。",
          );
        }
        assertCheckoutCaseTransition(
          checkoutCase.status as CheckoutCaseStatus,
          "paid",
        );
        if (checkoutCase.status !== "paid") {
          const paymentSync = await syncMedusaOrderPayment({
            container,
            orderId: checkoutCase.order_id,
            capturedBy: `telegram:${ownerId}`,
          });
          await service.updateCheckoutCases({
            id: checkoutCase.id,
            status: "paid",
          });
          await createEvent(
            service,
            checkoutCase.id,
            "owner",
            ownerId,
            "payment_confirmed_manually",
            {
              medusa_payment_action: paymentSync.type,
              medusa_payment_collection_id: paymentSync.payment_collection_id,
              medusa_payment_id: paymentSync.payment_id,
            },
          );
        }
        return {
          checkoutCase,
          customerMessage: `案件 ${checkoutCase.id} 已由店主確認收款，接著會安排出貨。`,
        };
      }

      if (command === "/ship") {
        const carrier = args[0];
        const trackingNumber = args[1];
        if (!carrier || !trackingNumber) {
          throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            "格式：/ship 訂單編號或案件編號 承運商 追蹤碼",
          );
        }
        if (!checkoutCase.order_id) {
          throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            "此案件尚未連結正式訂單，不能標記出貨。",
          );
        }
        assertCheckoutCaseTransition(
          checkoutCase.status as CheckoutCaseStatus,
          "shipped",
        );
        const fulfillmentSync =
          checkoutCase.status === "shipped"
            ? []
            : await ensureMedusaOrderShipped({
                container,
                orderId: checkoutCase.order_id,
                createdBy: `telegram:${ownerId}`,
              });
        const updated = (await service.updateCheckoutCases({
          id: checkoutCase.id,
          carrier,
          tracking_number: trackingNumber,
          status: "shipped",
        })) as unknown as CheckoutCaseRecord;
        await createEvent(
          service,
          checkoutCase.id,
          "owner",
          ownerId,
          "shipment_dispatched",
          {
            carrier,
            tracking_number: trackingNumber,
            medusa_fulfillments: fulfillmentSync,
          },
        );
        return {
          checkoutCase: updated,
          customerMessage: `案件 ${checkoutCase.id} 已出貨。\n承運商：${carrier}\n追蹤碼：${trackingNumber}`,
        };
      }

      if (command === "/done") {
        if (!checkoutCase.order_id) {
          throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            "此案件尚未連結正式訂單，不能標記完成。",
          );
        }
        assertCheckoutCaseTransition(
          checkoutCase.status as CheckoutCaseStatus,
          "completed",
        );
        if (checkoutCase.status !== "completed") {
          await completeMedusaOrder({
            container,
            orderId: checkoutCase.order_id,
          });
          await service.updateCheckoutCases({
            id: checkoutCase.id,
            status: "completed",
          });
          await createEvent(
            service,
            checkoutCase.id,
            "owner",
            ownerId,
            "order_completed",
            {
              medusa_order_id: checkoutCase.order_id,
              completion_source: "telegram_owner_command",
            },
          );
        }
        return {
          checkoutCase,
          customerMessage: `案件 ${checkoutCase.id} 已完成結案，感謝購買。商品若有任何狀況，請直接在此告知店主。`,
        };
      }

      const reason = args.join(" ").trim() || "由店主取消";
      assertCheckoutCaseTransition(
        checkoutCase.status as CheckoutCaseStatus,
        "canceled",
      );
      if (checkoutCase.status !== "canceled") {
        if (checkoutCase.order_id) {
          await cancelMedusaOrder({
            container,
            orderId: checkoutCase.order_id,
            canceledBy: `telegram:${ownerId}`,
          });
        }
        await service.updateCheckoutCases({
          id: checkoutCase.id,
          status: "canceled",
          metadata: {
            ...(checkoutCase.metadata || {}),
            cancel_reason: reason,
          },
        });
        await createEvent(
          service,
          checkoutCase.id,
          "owner",
          ownerId,
          "checkout_case_canceled",
          {
            reason,
          },
        );
      }
      return {
        checkoutCase,
        customerMessage: `案件 ${checkoutCase.id} 已取消。原因：${reason}`,
      };
    },
  });

  await notifyCustomer(mutation.checkoutCase, mutation.customerMessage);

  // 指令成功後回覆完整訂單卡（重讀最新案件＋訂單資料），
  // 讓店主不需要離開 Telegram 就能核對狀態與下一步。
  let ownerReply = `案件 ${mutation.checkoutCase.id} 已更新。`;
  try {
    const freshCase = (await service.retrieveCheckoutCase(
      mutation.checkoutCase.id,
    )) as unknown as CheckoutCaseRecord;
    const order = await loadOrderForCard({
      query,
      orderId: freshCase.order_id,
    });
    ownerReply = formatOwnerOrderCard({ checkoutCase: freshCase, order });
  } catch {
    // 卡片組裝失敗時退回簡短訊息，不影響已完成的狀態變更。
  }
  await sendTelegramMessage(String(message.chat.id), ownerReply);
  return true;
};

const handleQuoteLookup = async (
  service: CheckoutCaseModuleService,
  query: OrderQuery,
  message: TelegramMessage,
  text: string,
  owner: boolean,
) => {
  const [commandWithBot, reference, ...extra] = text.trim().split(/\s+/);
  const command = commandWithBot.split("@")[0].toLowerCase();
  if (command !== "/quote") {
    return false;
  }
  if (!reference || extra.length > 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "格式：/quote 訂單編號；此指令只查詢，不需輸入金額或幣種。",
    );
  }

  let checkoutCase: CheckoutCaseRecord;
  try {
    checkoutCase = (await resolveCheckoutCaseReference({
      service,
      query,
      reference,
    })) as unknown as CheckoutCaseRecord;
  } catch (error) {
    if (!owner && isRecoverableUserInputError(error)) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "找不到可查詢的訂單。",
      );
    }
    throw error;
  }
  if (
    !canTelegramUserReadCheckoutCase({
      senderId: message.from?.id,
      chatId: message.chat.id,
      telegramUserId: checkoutCase.telegram_user_id,
      telegramChatId: checkoutCase.telegram_chat_id,
      owner,
    })
  ) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "找不到可查詢的訂單。");
  }
  if (owner) {
    // 店主查詢回完整訂單卡（含商品、收件與下一步指令）；
    // 買家仍只看到金額與物流摘要，不多揭露。
    const order = await loadOrderForCard({
      query,
      orderId: checkoutCase.order_id,
    });
    await sendTelegramMessage(
      String(message.chat.id),
      formatOwnerOrderCard({ checkoutCase, order }),
    );
    return true;
  }
  await sendTelegramMessage(
    String(message.chat.id),
    formatCheckoutQuoteSummary({ reference, checkoutCase }),
  );
  return true;
};

const handleOwnerReply = async (
  service: CheckoutCaseModuleService,
  message: TelegramMessage,
  text: string,
) => {
  const replyToId = message.reply_to_message?.message_id;
  if (!replyToId) return false;

  const checkoutCase = await findOne(service, {
    owner_message_id: String(replyToId),
  });
  if (!checkoutCase?.telegram_chat_id) return false;

  await sendTelegramMessage(
    checkoutCase.telegram_chat_id,
    `店主回覆：\n${text}`,
  );
  await createEvent(
    service,
    checkoutCase.id,
    "owner",
    String(message.from?.id || message.chat.id),
    "owner_message_forwarded",
    { telegram_message_id: message.message_id },
  );
  return true;
};

const handleCustomerMessage = async (
  service: CheckoutCaseModuleService,
  message: TelegramMessage,
  text: string,
) => {
  const sender = message.from;
  if (!sender) return;

  const checkoutCase = await findOne(service, {
    telegram_chat_id: String(message.chat.id),
    telegram_user_id: String(sender.id),
  });
  if (!checkoutCase) {
    await sendTelegramMessage(
      String(message.chat.id),
      "這則 /start 沒有包含商店案件資料，為保護買家隱私無法自動選取訂單。請回到結帳頁重新開啟 Telegram 協助連結，並在 Telegram 顯示的「開始」按鈕啟用案件。",
    );
    return;
  }

  const ownerChatId = getTelegramOwnerChatId();
  if (!ownerChatId) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Telegram 店主帳號尚未設定。",
    );
  }

  const publicOrderReference = getPublicOrderReference(checkoutCase);
  const ownerMessage = await sendTelegramMessage(
    ownerChatId,
    `[${publicOrderReference ? `訂單 ${publicOrderReference}｜` : ""}案件 ${checkoutCase.id}]\n買家訊息：${text}\n回覆此訊息即可回覆買家。`,
  );
  await service.updateCheckoutCases({
    id: checkoutCase.id,
    owner_message_id: String(ownerMessage.message_id),
  });
  await createEvent(
    service,
    checkoutCase.id,
    "telegram_customer",
    String(sender.id),
    "customer_message_forwarded",
    { telegram_message_id: message.message_id },
  );
};

const isRecoverableUserInputError = (error: unknown) =>
  error instanceof MedusaError &&
  [
    MedusaError.Types.INVALID_DATA,
    MedusaError.Types.NOT_FOUND,
    MedusaError.Types.NOT_ALLOWED,
  ].includes(error.type);

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const secret = getHeader(req, "x-telegram-bot-api-secret-token");
  if (!isTelegramWebhookSecretValid(secret)) {
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "Telegram webhook 驗證失敗。",
    );
  }

  const update = (req.body || {}) as TelegramUpdate;
  const message = update.message;
  const text = message?.text?.trim();
  if (!message || !text) {
    res.status(200).json({ ok: true });
    return;
  }

  const service: CheckoutCaseModuleService =
    req.scope.resolve(CHECKOUT_CASE_MODULE);
  const query = req.scope.resolve(
    ContainerRegistrationKeys.QUERY,
  ) as OrderQuery;
  const isOwner = isTelegramOwnerUser(message.from?.id);

  try {
    const handledQuote = text.startsWith("/")
      ? await handleQuoteLookup(service, query, message, text, isOwner)
      : false;
    if (handledQuote) {
      // Quote lookup is read-only and limited to the bound buyer or owner.
    } else if (isOwner) {
      const handledCommand = text.startsWith("/")
        ? await handleOwnerCommand(req.scope, service, query, message, text)
        : false;
      if (!handledCommand) {
        const handledReply = await handleOwnerReply(service, message, text);
        if (!handledReply) {
          await sendTelegramMessage(
            String(message.chat.id),
            "請回覆一則案件訊息，或輸入 /help 查看案件指令。",
          );
        }
      }
    } else {
      const startMatch = text.match(/^\/start(?:@\w+)?\s+([A-Za-z0-9_-]+)$/);
      if (startMatch) {
        await handleStart(req.scope, service, message, startMatch[1]);
      } else {
        await handleCustomerMessage(service, message, text);
      }
    }
  } catch (error) {
    if (!isRecoverableUserInputError(error)) {
      throw error;
    }

    await sendTelegramMessage(
      String(message.chat.id),
      `無法處理此案件指令：${error.message}`,
    );
  }

  res.status(200).json({ ok: true });
}
