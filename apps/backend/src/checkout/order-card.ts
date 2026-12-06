import type { OrderQuery } from "./order-reference";
import { formatPublicOrderReference } from "./order-reference";

/**
 * 店主用完整訂單卡：讓收款、發貨、結案不需要離開 Telegram 去後台核對。
 *
 * 卡片一次帶齊：訂單編號、狀態、商品、金額、收件資訊、物流與
 * 「下一步指令」模板（帶好編號，直接複製可用）。
 * 這裡只做唯讀組字；任何狀態變更仍由既有的加固指令處理。
 */

export type OrderCardCase = {
  id: string;
  order_id?: string | null;
  status: string;
  currency_code: string;
  cart_total: string | number;
  shipping_amount?: string | number | null;
  shipping_currency?: string | null;
  usdt_amount?: string | null;
  carrier?: string | null;
  tracking_number?: string | null;
  metadata?: Record<string, unknown> | null;
};

export type OrderCardOrder = {
  id: string;
  display_id: number | string;
  created_at: string | Date;
  email?: string | null;
  items?: Array<{
    title?: string | null;
    quantity?: number | null;
  }> | null;
  shipping_address?: {
    first_name?: string | null;
    last_name?: string | null;
    phone?: string | null;
    address_1?: string | null;
    address_2?: string | null;
    city?: string | null;
    province?: string | null;
    postal_code?: string | null;
    country_code?: string | null;
  } | null;
};

export const caseStatusLabels: Record<string, string> = {
  draft: "準備中",
  awaiting_telegram: "等待連結 Telegram",
  negotiating: "正在商量交易與配送",
  awaiting_shipping_quote: "等待配送報價",
  awaiting_payment: "等待付款",
  payment_review: "正在核對鏈上付款",
  paid: "已確認收款",
  ready_to_ship: "準備出貨",
  shipped: "已出貨",
  completed: "已完成",
  canceled: "已取消",
  expired: "已過期",
};

export const getCasePublicReference = (checkoutCase: OrderCardCase) => {
  const reference = checkoutCase.metadata?.public_order_reference;
  return typeof reference === "string" && reference ? reference : null;
};

/** 依案件狀態給出下一步指令模板；reference 帶入可直接複製的編號。 */
export const nextActionHint = (status: string, reference: string) => {
  switch (status) {
    case "draft":
    case "awaiting_telegram":
      return "等待買家從結帳頁連結 Telegram。";
    case "negotiating":
      return `與買家確認後：需報運費用 /setquote ${reference} 金額 幣種；核實收款後用 /paid ${reference}。`;
    case "awaiting_shipping_quote":
      return `確認配送方式後報價：/setquote ${reference} 金額 usd`;
    case "awaiting_payment":
      return `查到可核實入帳後：/paid ${reference}`;
    case "payment_review":
      return `鏈上核對通過後：/paid ${reference}`;
    case "paid":
    case "ready_to_ship":
      return `交寄後回報：/ship ${reference} 承運商 追蹤碼`;
    case "shipped":
      return `買家收到貨後結案：/done ${reference}`;
    case "completed":
      return "已結案，記得留存憑證。";
    case "canceled":
    case "expired":
      return "案件已終止，不需要後續指令。";
    default:
      return `可用 /quote ${reference} 追蹤最新狀態。`;
  }
};

const formatAddress = (address: NonNullable<OrderCardOrder["shipping_address"]>) => {
  const name = [address.last_name, address.first_name]
    .filter(Boolean)
    .join("");
  const line = [
    address.postal_code,
    address.province,
    address.city,
    address.address_1,
    address.address_2,
  ]
    .filter(Boolean)
    .join(" ");
  const country = address.country_code
    ? address.country_code.toUpperCase()
    : null;
  return [
    name ? `收件人：${name}${address.phone ? `（${address.phone}）` : ""}` : null,
    line ? `地址：${line}${country ? `［${country}］` : ""}` : null,
  ].filter(Boolean) as string[];
};

export const formatOwnerOrderCard = ({
  checkoutCase,
  order,
}: {
  checkoutCase: OrderCardCase;
  order?: OrderCardOrder | null;
}) => {
  const reference =
    getCasePublicReference(checkoutCase) ||
    (order
      ? formatPublicOrderReference({
          displayId: order.display_id,
          createdAt: order.created_at,
        })
      : null);
  const commandReference = reference || checkoutCase.id;

  const lines: string[] = [];
  lines.push(
    reference
      ? `訂單 ${reference}（案件 ${checkoutCase.id}）`
      : `案件 ${checkoutCase.id}（尚未連結正式訂單）`,
  );
  lines.push(
    `狀態：${caseStatusLabels[checkoutCase.status] || checkoutCase.status}`,
  );

  const items = order?.items?.filter((item) => item?.title) || [];
  if (items.length) {
    lines.push("商品：");
    for (const item of items) {
      lines.push(`・${item.title}${item.quantity ? ` ×${item.quantity}` : ""}`);
    }
  }

  lines.push(
    `商品金額：${checkoutCase.cart_total} ${checkoutCase.currency_code.toUpperCase()}`,
  );
  lines.push(
    checkoutCase.shipping_amount !== null &&
      checkoutCase.shipping_amount !== undefined
      ? `配送費：${checkoutCase.shipping_amount} ${(checkoutCase.shipping_currency || checkoutCase.currency_code).toUpperCase()}`
      : "配送費：待確認",
  );
  if (checkoutCase.usdt_amount) {
    lines.push(`USDT 應付：${checkoutCase.usdt_amount} USDT`);
  }

  if (order?.shipping_address) {
    lines.push(...formatAddress(order.shipping_address));
  }

  if (checkoutCase.carrier || checkoutCase.tracking_number) {
    lines.push(
      `物流：${checkoutCase.carrier || "—"}／${checkoutCase.tracking_number || "—"}`,
    );
  }

  lines.push(`下一步：${nextActionHint(checkoutCase.status, commandReference)}`);
  return lines.join("\n");
};

/** /pending 待辦清單會列出的狀態：所有還需要店主動作的案件。 */
export const PENDING_CASE_STATUSES = [
  "awaiting_telegram",
  "negotiating",
  "awaiting_shipping_quote",
  "awaiting_payment",
  "payment_review",
  "paid",
  "ready_to_ship",
  "shipped",
] as const;

export const formatPendingCaseList = (cases: OrderCardCase[], limit = 10) => {
  if (!cases.length) {
    return "目前沒有待辦案件。";
  }
  const visible = cases.slice(0, limit);
  const lines = visible.map((checkoutCase) => {
    const reference = getCasePublicReference(checkoutCase) || checkoutCase.id;
    return [
      `・${reference}｜${caseStatusLabels[checkoutCase.status] || checkoutCase.status}`,
      `　${nextActionHint(checkoutCase.status, reference)}`,
    ].join("\n");
  });
  const header = `待辦案件 ${cases.length} 件${cases.length > visible.length ? `（只顯示前 ${visible.length} 件）` : ""}：`;
  return [header, ...lines].join("\n");
};

/** 讀取訂單卡需要的訂單資料；查詢失敗回 null，讓卡片退化而不是整則失敗。 */
export const loadOrderForCard = async ({
  query,
  orderId,
}: {
  query: OrderQuery;
  orderId?: string | null;
}): Promise<OrderCardOrder | null> => {
  if (!orderId) return null;
  try {
    const { data } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "created_at",
        "email",
        "items.title",
        "items.quantity",
        "shipping_address.first_name",
        "shipping_address.last_name",
        "shipping_address.phone",
        "shipping_address.address_1",
        "shipping_address.address_2",
        "shipping_address.city",
        "shipping_address.province",
        "shipping_address.postal_code",
        "shipping_address.country_code",
      ],
      filters: { id: orderId },
    });
    return (data[0] as OrderCardOrder) || null;
  } catch {
    return null;
  }
};
