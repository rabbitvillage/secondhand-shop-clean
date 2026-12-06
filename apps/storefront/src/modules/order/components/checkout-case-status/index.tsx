import { StoreCheckoutCase } from "@lib/data/checkout-case"
import { Heading, Text } from "@modules/common/components/ui"

const statusLabels: Record<string, string> = {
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
}

const CheckoutCaseStatus = ({
  checkoutCase,
}: {
  checkoutCase?: StoreCheckoutCase
}) => {
  if (!checkoutCase) return null

  return (
    <section className="border border-ui-border-base rounded-rounded p-5">
      <Heading level="h2" className="text-xl-semi mb-3">
        交易核對狀態
      </Heading>
      <dl className="grid gap-2 text-small-regular">
        <div className="flex justify-between gap-4">
          <dt className="text-ui-fg-muted">處理路徑</dt>
          <dd>
            {checkoutCase.mode === "usdt_trc20"
              ? "USDT（TRC20）鏈上付款"
              : "Telegram 交易協助"}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-ui-fg-muted">狀態</dt>
          <dd>{statusLabels[checkoutCase.status] || checkoutCase.status}</dd>
        </div>
        {checkoutCase.usdt_amount && (
          <div className="flex justify-between gap-4">
            <dt className="text-ui-fg-muted">應付金額</dt>
            <dd>{checkoutCase.usdt_amount} USDT</dd>
          </div>
        )}
        {checkoutCase.tx_hash && (
          <div>
            <dt className="text-ui-fg-muted mb-1">交易雜湊</dt>
            <dd className="break-all font-mono">{checkoutCase.tx_hash}</dd>
          </div>
        )}
        {checkoutCase.carrier && (
          <div className="flex justify-between gap-4">
            <dt className="text-ui-fg-muted">承運商</dt>
            <dd>{checkoutCase.carrier}</dd>
          </div>
        )}
        {checkoutCase.tracking_number && (
          <div className="flex justify-between gap-4">
            <dt className="text-ui-fg-muted">追蹤碼</dt>
            <dd>{checkoutCase.tracking_number}</dd>
          </div>
        )}
      </dl>
      {checkoutCase.mode === "telegram_assisted" &&
        checkoutCase.status === "awaiting_telegram" && (
          <Text className="text-ui-fg-subtle mt-4">
            請回到剛才開啟的 Telegram 視窗完成案件綁定。
          </Text>
        )}
    </section>
  )
}

export default CheckoutCaseStatus
