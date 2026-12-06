"use client"

import {
  CheckoutPayerType,
  claimUsdtPayment,
  createUsdtCheckoutCase,
} from "@lib/data/checkout-case"
import storefrontErrorMessage from "@lib/util/storefront-error-message"
import { Button, Text } from "@modules/common/components/ui"
import { QRCodeSVG } from "qrcode.react"
import { useRouter } from "next/navigation"
import { FormEvent, useState } from "react"

type PaymentSession = {
  id: string
  data?: Record<string, unknown>
}

const asText = (value: unknown) => (typeof value === "string" ? value : "")

const UsdtPaymentDetails = ({
  cartId,
  paymentSession,
}: {
  cartId: string
  paymentSession?: PaymentSession
}) => {
  const router = useRouter()
  const data = paymentSession?.data || {}
  const walletAddress = asText(data.wallet_address)
  const amount = asText(data.settlement_amount_usdt)
  const quoteExpiresAt = asText(data.quote_expires_at)
  const [transactionHash, setTransactionHash] = useState("")
  const [payerType, setPayerType] = useState<CheckoutPayerType>("self")
  const [payerName, setPayerName] = useState("")
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const copyWallet = async () => {
    await navigator.clipboard.writeText(walletAddress)
    setMessage("收款地址已複製。")
  }

  const verifyPayment = async (event: FormEvent) => {
    event.preventDefault()
    if (!paymentSession) return

    setLoading(true)
    setError(null)
    setMessage(null)
    try {
      const prepared = await createUsdtCheckoutCase({
        cartId,
        paymentSessionId: paymentSession.id,
        payerType,
        payerName,
      })
      const result = await claimUsdtPayment({
        checkoutCaseId: prepared.checkout_case.id,
        transactionHash,
        payerType,
        payerName,
      })
      setMessage(
        result.checkout_case.status === "paid"
          ? "鏈上交易已確認，可以繼續完成訂單。"
          : result.checkout_case.metadata?.verification_message ||
              "交易已登記，等待鏈上確認。",
      )
      router.refresh()
    } catch (cause) {
      setError(storefrontErrorMessage(cause))
    } finally {
      setLoading(false)
    }
  }

  if (!paymentSession || !walletAddress || !amount) {
    return (
      <Text className="mt-4 text-small-regular text-ui-fg-muted">
        選擇此方式後按「繼續確認內容」，系統會建立本次訂單的專屬金額。
      </Text>
    )
  }

  return (
    <div className="mt-4 border-t border-ui-border-base pt-5">
      <div className="grid grid-cols-1 small:grid-cols-[176px_1fr] gap-6">
        <div className="bg-white rounded-rounded p-3 w-fit">
          <QRCodeSVG
            value={walletAddress}
            size={152}
            level="H"
            aria-label="USDT TRC20 收款地址 QR Code"
          />
        </div>
        <div className="min-w-0">
          <Text className="text-small-regular text-ui-fg-muted">
            網路：TRON TRC20
          </Text>
          <Text className="text-xl-semi mt-1">{amount} USDT</Text>
          <Text className="text-small-regular text-ui-fg-muted mt-3">
            收款地址
          </Text>
          <code className="block break-all text-small-regular mt-1">
            {walletAddress}
          </code>
          <Button
            type="button"
            variant="secondary"
            size="small"
            className="mt-3"
            onClick={copyWallet}
          >
            複製地址
          </Button>
          {quoteExpiresAt && (
            <Text className="text-small-regular text-ui-fg-muted mt-3">
              報價有效至：{new Date(quoteExpiresAt).toLocaleString()}
            </Text>
          )}
        </div>
      </div>

      <div className="rounded-rounded bg-ui-bg-field border border-ui-border-base p-4 mt-5 text-small-regular">
        只接受 USDT 的 TRC20 網路。請核對金額與地址；請勿傳送其他代幣或使用其他網路。
      </div>

      <form onSubmit={verifyPayment} className="mt-5 grid gap-3">
        <label className="grid gap-1">
          <span className="text-small-regular">付款來源</span>
          <select
            value={payerType}
            onChange={(event) =>
              setPayerType(event.target.value as CheckoutPayerType)
            }
            className="h-11 rounded-md border border-ui-border-base px-3 bg-ui-bg-base"
          >
            <option value="self">本人錢包</option>
            <option value="third_party">第三方代付</option>
            <option value="exchange">交易所提領</option>
          </select>
        </label>
        {payerType !== "self" && (
          <label className="grid gap-1">
            <span className="text-small-regular">付款人或交易所名稱（選填）</span>
            <input
              value={payerName}
              onChange={(event) => setPayerName(event.target.value)}
              className="h-11 rounded-md border border-ui-border-base px-3"
              maxLength={120}
            />
          </label>
        )}
        <label className="grid gap-1">
          <span className="text-small-regular">交易雜湊</span>
          <input
            value={transactionHash}
            onChange={(event) => setTransactionHash(event.target.value)}
            className="h-11 rounded-md border border-ui-border-base px-3 font-mono"
            placeholder="64 碼十六進位交易雜湊"
            minLength={64}
            maxLength={64}
            required
          />
        </label>
        <Button
          type="submit"
          variant="secondary"
          isLoading={loading}
          disabled={transactionHash.trim().length !== 64}
        >
          我已轉帳，核對鏈上交易
        </Button>
      </form>
      {message && (
        <Text className="text-small-regular text-ui-fg-interactive mt-3">
          {message}
        </Text>
      )}
      {error && (
        <Text className="text-small-regular text-ui-fg-error mt-3">
          {error}
        </Text>
      )}
    </div>
  )
}

export default UsdtPaymentDetails
