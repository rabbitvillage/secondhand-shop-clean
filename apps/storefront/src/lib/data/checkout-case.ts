"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import { getAuthHeaders, getCacheTag } from "./cookies"
import { revalidateTag } from "next/cache"

export type CheckoutCaseMode = "telegram_assisted" | "usdt_trc20"
export type CheckoutPayerType = "self" | "third_party" | "exchange"

export type StoreCheckoutCase = {
  id: string
  cart_id: string
  order_id?: string | null
  payment_session_id?: string | null
  mode: CheckoutCaseMode
  status: string
  currency_code: string
  cart_total: number
  usdt_amount?: string | null
  quote_rate?: string | null
  quote_expires_at?: string | null
  tx_hash?: string | null
  sender_address?: string | null
  carrier?: string | null
  tracking_number?: string | null
  metadata?: {
    assistance_requested_at?: string
    payment_claimed_at?: string
    verification_message?: string
  }
}

type CheckoutCaseResponse = {
  checkout_case: StoreCheckoutCase
  telegram_bot_url?: string | null
}

const postCheckoutCase = async (
  path: string,
  body: Record<string, unknown>,
) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.client
    .fetch<CheckoutCaseResponse>(path, {
      method: "POST",
      body,
      headers,
      cache: "no-store",
    })
    .catch(medusaError)
}

export const requestTelegramAssistance = async (cartId: string) =>
  postCheckoutCase("/store/checkout-cases", {
    cart_id: cartId,
    mode: "telegram_assisted",
  })

export const createUsdtCheckoutCase = async ({
  cartId,
  paymentSessionId,
  payerType = "self",
  payerName,
}: {
  cartId: string
  paymentSessionId: string
  payerType?: CheckoutPayerType
  payerName?: string
}) =>
  postCheckoutCase("/store/checkout-cases", {
    cart_id: cartId,
    mode: "usdt_trc20",
    payment_session_id: paymentSessionId,
    payer_type: payerType,
    payer_name: payerName,
  })

export const claimUsdtPayment = async ({
  checkoutCaseId,
  transactionHash,
  payerType,
  payerName,
}: {
  checkoutCaseId: string
  transactionHash: string
  payerType: CheckoutPayerType
  payerName?: string
}) =>
  postCheckoutCase(`/store/checkout-cases/${checkoutCaseId}/claim`, {
    tx_hash: transactionHash,
    payer_type: payerType,
    payer_name: payerName,
  })

export const linkCheckoutCaseOrder = async ({
  cartId,
  orderId,
}: {
  cartId: string
  orderId: string
}) => {
  const headers = {
    ...(await getAuthHeaders()),
  }
  await sdk.client
    .fetch("/store/checkout-cases/link-order", {
      method: "POST",
      body: { cart_id: cartId, order_id: orderId },
      headers,
      cache: "no-store",
    })
    .catch(medusaError)

  const ordersTag = await getCacheTag("orders")
  revalidateTag(ordersTag)
}

export const listCheckoutCases = async (filters?: {
  cartId?: string
  orderId?: string
}) => {
  const headers = {
    ...(await getAuthHeaders()),
  }
  const query = new URLSearchParams()
  if (filters?.cartId) query.set("cart_id", filters.cartId)
  if (filters?.orderId) query.set("order_id", filters.orderId)

  return sdk.client
    .fetch<{ checkout_cases: StoreCheckoutCase[] }>(
      `/store/checkout-cases${query.size ? `?${query.toString()}` : ""}`,
      {
        method: "GET",
        headers,
        cache: "no-store",
      },
    )
    .then((result) => result.checkout_cases)
    .catch(() => [])
}
