import { defineRouteConfig } from "@medusajs/admin-sdk";
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Text,
} from "@medusajs/ui";
import { useCallback, useEffect, useMemo, useState } from "react";

/**
 * 賣家案件管理頁：把報價、確認收款、出貨、結案與取消整合在同一頁，
 * 與 Telegram 指令等價（同一組加固後端路由），後台與 TG 看到的是同一份真相。
 *
 * 狀態文案與待辦定義刻意與後端 order-card 保持一致；
 * admin bundle 獨立打包，不 import 伺服器端模組，因此在此維護一份對照。
 */

type CheckoutCaseEvent = {
  id: string;
  event_type: string;
  actor_type: string;
  created_at: string;
  payload?: Record<string, unknown> | null;
};

type CheckoutCase = {
  id: string;
  status: string;
  order_id?: string | null;
  currency_code: string;
  cart_total: string | number;
  shipping_amount?: string | number | null;
  shipping_currency?: string | null;
  usdt_amount?: string | null;
  tx_hash?: string | null;
  carrier?: string | null;
  tracking_number?: string | null;
  telegram_username?: string | null;
  updated_at?: string;
  metadata?: Record<string, unknown> | null;
  events?: CheckoutCaseEvent[];
};

const statusLabels: Record<string, string> = {
  draft: "準備中",
  awaiting_telegram: "等待連結 Telegram",
  negotiating: "商量交易與配送",
  awaiting_shipping_quote: "等待配送報價",
  awaiting_payment: "等待付款",
  payment_review: "核對鏈上付款",
  paid: "已確認收款",
  ready_to_ship: "準備出貨",
  shipped: "已出貨",
  completed: "已完成",
  canceled: "已取消",
  expired: "已過期",
};

const pendingStatuses = new Set([
  "awaiting_telegram",
  "negotiating",
  "awaiting_shipping_quote",
  "awaiting_payment",
  "payment_review",
  "paid",
  "ready_to_ship",
  "shipped",
]);

const statusTone = (status: string): "green" | "orange" | "red" | "grey" => {
  if (status === "completed") return "green";
  if (status === "canceled" || status === "expired") return "red";
  if (pendingStatuses.has(status)) return "orange";
  return "grey";
};

const eventLabels: Record<string, string> = {
  checkout_case_created: "案件建立",
  telegram_account_bound: "買家連結 Telegram",
  order_linked: "綁定正式訂單",
  order_reference_repaired: "訂單編號補正",
  shipping_quoted: "配送費報價",
  payment_claim_submitted: "買家提交付款雜湊",
  payment_confirmed_manually: "店主確認收款",
  shipment_dispatched: "標記出貨",
  order_completed: "訂單完成結案",
  checkout_case_canceled: "案件取消",
  customer_message_forwarded: "買家訊息轉發",
  owner_message_forwarded: "店主回覆轉發",
  admin_updated: "後台更新",
};

const referenceOf = (checkoutCase: CheckoutCase) => {
  const reference = checkoutCase.metadata?.public_order_reference;
  return typeof reference === "string" && reference
    ? reference
    : checkoutCase.id;
};

const formatDateTime = (value?: string) =>
  value ? new Date(value).toLocaleString("zh-TW", { hour12: false }) : "—";

const formatMoney = (
  amount: string | number | null | undefined,
  currency?: string | null,
) =>
  amount === null || amount === undefined || amount === ""
    ? "待確認"
    : `${amount} ${(currency || "").toUpperCase()}`.trim();

const CheckoutCasesPage = () => {
  const [cases, setCases] = useState<CheckoutCase[]>([]);
  const [selected, setSelected] = useState<CheckoutCase | null>(null);
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [loading, setLoading] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [quoteAmount, setQuoteAmount] = useState("");
  const [quoteCurrency, setQuoteCurrency] = useState("usd");
  const [carrier, setCarrier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");

  const loadCases = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/admin/checkout-cases`, {
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error("載入案件清單失敗。");
      const payload = (await response.json()) as {
        checkout_cases?: CheckoutCase[];
      };
      setCases(payload.checkout_cases || []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "載入案件清單失敗。");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async (checkoutCaseId: string) => {
    setError("");
    try {
      const response = await fetch(
        `/admin/checkout-cases/${checkoutCaseId}`,
        { headers: { Accept: "application/json" } },
      );
      if (!response.ok) throw new Error("載入案件詳情失敗。");
      const payload = (await response.json()) as {
        checkout_case?: CheckoutCase;
      };
      setSelected(payload.checkout_case || null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "載入案件詳情失敗。");
    }
  }, []);

  useEffect(() => {
    void loadCases();
  }, [loadCases]);

  const visibleCases = useMemo(() => {
    const list =
      filter === "pending"
        ? cases.filter((item) => pendingStatuses.has(item.status))
        : cases;
    return [...list].sort((left, right) => {
      const leftPending = pendingStatuses.has(left.status) ? 0 : 1;
      const rightPending = pendingStatuses.has(right.status) ? 0 : 1;
      if (leftPending !== rightPending) return leftPending - rightPending;
      return (right.updated_at || "").localeCompare(left.updated_at || "");
    });
  }, [cases, filter]);

  const act = useCallback(
    async (body: Record<string, unknown>, confirmText?: string) => {
      if (!selected) return;
      if (confirmText && !window.confirm(confirmText)) return;
      setWorking(true);
      setMessage("");
      setError("");
      try {
        const response = await fetch(
          `/admin/checkout-cases/${selected.id}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          },
        );
        const payload = (await response.json().catch(() => ({}))) as {
          checkout_case?: CheckoutCase;
          message?: string;
        };
        if (!response.ok) {
          throw new Error(payload.message || "操作失敗。");
        }
        setMessage("已更新，狀態與 Telegram 端同步。");
        await loadDetail(selected.id);
        await loadCases();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "操作失敗。");
      } finally {
        setWorking(false);
      }
    },
    [selected, loadCases, loadDetail],
  );

  const status = selected?.status || "";
  const canQuote = status === "negotiating" || status === "awaiting_shipping_quote";
  const canMarkPaid = status === "awaiting_payment" || status === "payment_review" || status === "negotiating";
  const canShip = status === "paid" || status === "ready_to_ship";
  const canComplete = status === "shipped";
  const canCancel =
    Boolean(status) && !["completed", "canceled", "expired"].includes(status);

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h1">案件管理</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            報價、收款、出貨、結案都在這裡；與 Telegram 指令共用同一套安全規則。
          </Text>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="small"
            variant={filter === "pending" ? "primary" : "secondary"}
            onClick={() => setFilter("pending")}
          >
            待辦
          </Button>
          <Button
            size="small"
            variant={filter === "all" ? "primary" : "secondary"}
            onClick={() => setFilter("all")}
          >
            全部
          </Button>
          <Button
            size="small"
            variant="secondary"
            isLoading={loading}
            onClick={() => void loadCases()}
          >
            重新整理
          </Button>
        </div>
      </div>

      <div className="px-6 py-4">
        {error ? (
          <Text size="small" className="text-ui-fg-error">
            {error}
          </Text>
        ) : null}
        {message ? (
          <Text size="small" className="text-ui-fg-subtle">
            {message}
          </Text>
        ) : null}

        {visibleCases.length === 0 ? (
          <Text className="py-6 text-ui-fg-subtle">
            {loading
              ? "載入中…"
              : filter === "pending"
                ? "目前沒有待辦案件。"
                : "目前沒有任何案件。"}
          </Text>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-ui-fg-subtle">
                  <th className="py-2 pr-4">訂單編號</th>
                  <th className="py-2 pr-4">狀態</th>
                  <th className="py-2 pr-4">商品金額</th>
                  <th className="py-2 pr-4">配送費</th>
                  <th className="py-2 pr-4">物流</th>
                  <th className="py-2 pr-4">更新時間</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {visibleCases.map((item) => (
                  <tr key={item.id} className="border-t">
                    <td className="py-2 pr-4 font-mono">{referenceOf(item)}</td>
                    <td className="py-2 pr-4">
                      <Badge size="2xsmall" color={statusTone(item.status)}>
                        {statusLabels[item.status] || item.status}
                      </Badge>
                    </td>
                    <td className="py-2 pr-4">
                      {formatMoney(item.cart_total, item.currency_code)}
                    </td>
                    <td className="py-2 pr-4">
                      {formatMoney(
                        item.shipping_amount,
                        item.shipping_currency || item.currency_code,
                      )}
                    </td>
                    <td className="py-2 pr-4">
                      {item.carrier || item.tracking_number
                        ? `${item.carrier || "—"}／${item.tracking_number || "—"}`
                        : "—"}
                    </td>
                    <td className="py-2 pr-4">{formatDateTime(item.updated_at)}</td>
                    <td className="py-2">
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={() => void loadDetail(item.id)}
                      >
                        檢視
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected ? (
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <Heading level="h2">案件 {referenceOf(selected)}</Heading>
            <Badge color={statusTone(selected.status)}>
              {statusLabels[selected.status] || selected.status}
            </Badge>
          </div>
          <div className="mt-2 grid gap-1">
            <Text size="small">案件編號：{selected.id}</Text>
            <Text size="small">
              商品金額：{formatMoney(selected.cart_total, selected.currency_code)}
              ｜配送費：
              {formatMoney(
                selected.shipping_amount,
                selected.shipping_currency || selected.currency_code,
              )}
              {selected.usdt_amount
                ? `｜USDT 應付：${selected.usdt_amount} USDT`
                : ""}
            </Text>
            {selected.tx_hash ? (
              <Text size="small">
                買家提交雜湊：{selected.tx_hash}（僅為宣稱，放款前必須鏈上核對）
              </Text>
            ) : null}
            {selected.telegram_username ? (
              <Text size="small">買家 Telegram：@{selected.telegram_username}</Text>
            ) : null}
          </div>

          <div className="mt-4 grid gap-4">
            {canQuote ? (
              <div className="flex flex-wrap items-end gap-2">
                <div>
                  <Label size="small">配送費金額</Label>
                  <Input
                    size="small"
                    value={quoteAmount}
                    onChange={(event) => setQuoteAmount(event.target.value)}
                    placeholder="例如 120"
                  />
                </div>
                <div>
                  <Label size="small">幣別</Label>
                  <select
                    className="block h-8 rounded-md border px-2 text-sm"
                    value={quoteCurrency}
                    onChange={(event) => setQuoteCurrency(event.target.value)}
                  >
                    <option value="twd">TWD</option>
                    <option value="cny">CNY</option>
                    <option value="usd">USD</option>
                  </select>
                </div>
                <Button
                  size="small"
                  isLoading={working}
                  disabled={!/^\d+(\.\d{1,6})?$/.test(quoteAmount)}
                  onClick={() =>
                    void act({
                      status: "awaiting_payment",
                      shipping_amount: Number(quoteAmount),
                      shipping_currency: quoteCurrency,
                    })
                  }
                >
                  送出報價
                </Button>
              </div>
            ) : null}

            {canMarkPaid ? (
              <div className="flex items-center gap-3">
                <Button
                  size="small"
                  isLoading={working}
                  onClick={() =>
                    void act(
                      { status: "paid" },
                      "確認已查到可核實入帳？付款截圖與聊天訊息不能當作收款依據。",
                    )
                  }
                >
                  確認收款
                </Button>
                <Text size="small" className="text-ui-fg-subtle">
                  紅線：USDT 必須先通過鏈上核對；不可只憑截圖。
                </Text>
              </div>
            ) : null}

            {canShip ? (
              <div className="flex flex-wrap items-end gap-2">
                <div>
                  <Label size="small">承運商</Label>
                  <Input
                    size="small"
                    value={carrier}
                    onChange={(event) => setCarrier(event.target.value)}
                    placeholder="例如 黑貓"
                  />
                </div>
                <div>
                  <Label size="small">追蹤碼</Label>
                  <Input
                    size="small"
                    value={trackingNumber}
                    onChange={(event) => setTrackingNumber(event.target.value)}
                    placeholder="真實追蹤碼"
                  />
                </div>
                <Button
                  size="small"
                  isLoading={working}
                  disabled={!carrier.trim() || !trackingNumber.trim()}
                  onClick={() =>
                    void act({
                      status: "shipped",
                      carrier: carrier.trim(),
                      tracking_number: trackingNumber.trim(),
                    })
                  }
                >
                  標記出貨
                </Button>
              </div>
            ) : null}

            {canComplete ? (
              <div className="flex items-center gap-3">
                <Button
                  size="small"
                  isLoading={working}
                  onClick={() =>
                    void act(
                      { status: "completed" },
                      "確認買家已收到商品？結案後案件與 Medusa 訂單會一起標記完成。",
                    )
                  }
                >
                  標記完成
                </Button>
                <Text size="small" className="text-ui-fg-subtle">
                  等同 Telegram 的 /done。
                </Text>
              </div>
            ) : null}

            {canCancel ? (
              <div>
                <Button
                  size="small"
                  variant="danger"
                  isLoading={working}
                  onClick={() =>
                    void act(
                      { status: "canceled" },
                      "確定取消此案件？已連結的正式訂單會走 Medusa 取消流程。",
                    )
                  }
                >
                  取消案件
                </Button>
              </div>
            ) : null}
          </div>

          <div className="mt-6">
            <Heading level="h3">事件紀錄</Heading>
            <div className="mt-2 grid gap-1">
              {(selected.events || [])
                .slice()
                .sort((left, right) =>
                  (right.created_at || "").localeCompare(left.created_at || ""),
                )
                .map((event) => (
                  <Text key={event.id} size="small" className="text-ui-fg-subtle">
                    {formatDateTime(event.created_at)}｜
                    {eventLabels[event.event_type] || event.event_type}
                    {event.actor_type === "owner"
                      ? "（店主）"
                      : event.actor_type === "telegram_customer"
                        ? "（買家）"
                        : "（系統）"}
                  </Text>
                ))}
              {(selected.events || []).length === 0 ? (
                <Text size="small" className="text-ui-fg-subtle">
                  尚無事件。
                </Text>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "案件管理",
});

export default CheckoutCasesPage;
