"use client"

import { requestTelegramAssistance } from "@lib/data/checkout-case"
import storefrontErrorMessage from "@lib/util/storefront-error-message"
import { Button, Heading, Text } from "@modules/common/components/ui"
import { useState } from "react"

const CheckoutAssistance = ({
  cartId,
  ready,
}: {
  cartId: string
  ready: boolean
}) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [botUrl, setBotUrl] = useState<string | null>(null)

  const openTelegram = async () => {
    setLoading(true)
    setError(null)
    const target = window.open("", "_blank")

    try {
      const result = await requestTelegramAssistance(cartId)
      const url = result.telegram_bot_url
      if (!url) {
        throw new Error("目前無法建立 Telegram 協助連結。")
      }
      setBotUrl(url)
      if (target) {
        target.opener = null
        target.location.href = url
      } else {
        window.location.href = url
      }
    } catch (cause) {
      target?.close()
      setError(storefrontErrorMessage(cause))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="rounded-rounded border border-ui-border-base bg-ui-bg-subtle p-6">
      <Heading level="h2" className="text-xl-semi mb-2">
        需要先商量交易？
      </Heading>
      <Text className="text-ui-fg-subtle mb-4">
        Telegram
        只負責這張訂單的商品、配送與付款核對，不會另外建立一張訂單。開啟後請按
        Telegram 顯示的「開始」按鈕啟用本筆案件；手動輸入沒有案件碼的 /start
        無法辨識訂單。
      </Text>
      <div className="flex flex-col small:flex-row gap-3">
        <Button
          type="button"
          variant="secondary"
          onClick={openTelegram}
          disabled={!ready}
          isLoading={loading}
        >
          開啟 Telegram 交易協助
        </Button>
        <Button type="button" variant="secondary" disabled>
          線上金流（準備中）
        </Button>
      </div>
      {!ready && (
        <Text className="text-small-regular text-ui-fg-muted mt-3">
          請先登入、補齊會員資料、配送地址並選擇配送方式。
        </Text>
      )}
      {botUrl && (
        <a
          href={botUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-block mt-3 text-small-regular text-ui-fg-interactive underline"
        >
          若 Telegram 沒有顯示「開始」，點此重新開啟含案件資料的連結
        </a>
      )}
      {error && (
        <Text className="text-small-regular text-ui-fg-error mt-3">
          {error}
        </Text>
      )}
    </section>
  )
}

export default CheckoutAssistance
