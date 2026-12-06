"use client"

import {
  cartRequiresManualShippingQuote,
  isManual,
  isStripeLike,
  isUsdtTrc20,
} from "@lib/constants"
import { placeOrder } from "@lib/data/cart"
import {
  createUsdtCheckoutCase,
  requestTelegramAssistance,
} from "@lib/data/checkout-case"
import storefrontErrorMessage from "@lib/util/storefront-error-message"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import { useElements, useStripe } from "@stripe/react-stripe-js"
import React, { useState } from "react"
import ErrorMessage from "../error-message"

type PaymentButtonProps = {
  cart: HttpTypes.StoreCart
  "data-testid": string
}

const PaymentButton: React.FC<PaymentButtonProps> = ({
  cart,
  "data-testid": dataTestId,
}) => {
  const notReady =
    !cart ||
    !cart.shipping_address ||
    !cart.billing_address ||
    !cart.email ||
    (cart.shipping_methods?.length ?? 0) < 1

  const paymentSession = cart.payment_collection?.payment_sessions?.[0]
  if (
    cartRequiresManualShippingQuote(cart) &&
    !isManual(paymentSession?.provider_id)
  ) {
    return <Button disabled>國際運費需先透過 Telegram 取得人工報價</Button>
  }

  switch (true) {
    case isStripeLike(paymentSession?.provider_id):
      return (
        <StripePaymentButton
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case isManual(paymentSession?.provider_id):
      return (
        <TelegramPaymentButton
          cart={cart}
          notReady={notReady}
          data-testid={dataTestId}
        />
      )
    case isUsdtTrc20(paymentSession?.provider_id):
      return (
        <UsdtPaymentButton
          cart={cart}
          notReady={notReady}
          data-testid={dataTestId}
        />
      )
    default:
      return <Button disabled>請選擇付款方式</Button>
  }
}

const StripePaymentButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const onPaymentCompleted = async () => {
    await placeOrder()
      .catch((err) => {
        setErrorMessage(storefrontErrorMessage(err))
      })
      .finally(() => {
        setSubmitting(false)
      })
  }

  const stripe = useStripe()
  const elements = useElements()
  const card = elements?.getElement("card")

  const session = cart.payment_collection?.payment_sessions?.find(
    (s) => s.status === "pending",
  )

  const disabled = !stripe || !elements ? true : false

  const handlePayment = async () => {
    setSubmitting(true)

    if (!stripe || !elements || !card || !cart) {
      setSubmitting(false)
      return
    }

    await stripe
      .confirmCardPayment(session?.data.client_secret as string, {
        payment_method: {
          card: card,
          billing_details: {
            name:
              cart.billing_address?.first_name +
              " " +
              cart.billing_address?.last_name,
            address: {
              city: cart.billing_address?.city ?? undefined,
              country: cart.billing_address?.country_code ?? undefined,
              line1: cart.billing_address?.address_1 ?? undefined,
              line2: cart.billing_address?.address_2 ?? undefined,
              postal_code: cart.billing_address?.postal_code ?? undefined,
              state: cart.billing_address?.province ?? undefined,
            },
            email: cart.email,
            phone: cart.billing_address?.phone ?? undefined,
          },
        },
      })
      .then(({ error, paymentIntent }) => {
        if (error) {
          const pi = error.payment_intent

          if (
            (pi && pi.status === "requires_capture") ||
            (pi && pi.status === "succeeded")
          ) {
            onPaymentCompleted()
          }

          setErrorMessage(error ? storefrontErrorMessage(error) : null)
          return
        }

        if (
          (paymentIntent && paymentIntent.status === "requires_capture") ||
          paymentIntent.status === "succeeded"
        ) {
          return onPaymentCompleted()
        }

        return
      })
  }

  return (
    <>
      <Button
        disabled={disabled || notReady}
        onClick={handlePayment}
        size="large"
        isLoading={submitting}
        data-testid={dataTestId}
      >
        確認訂單
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="stripe-payment-error-message"
      />
    </>
  )
}

const TelegramPaymentButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const onPaymentCompleted = async () => {
    const target = window.open("", "_blank")
    try {
      const assistance = await requestTelegramAssistance(cart.id)
      if (assistance.telegram_bot_url) {
        if (target) {
          target.opener = null
          target.location.href = assistance.telegram_bot_url
        } else {
          window.location.href = assistance.telegram_bot_url
        }
      } else {
        target?.close()
      }

      await placeOrder()
    } catch (err) {
      target?.close()
      setErrorMessage(storefrontErrorMessage(err))
      setSubmitting(false)
    }
  }

  const handlePayment = () => {
    setSubmitting(true)

    onPaymentCompleted()
  }

  return (
    <>
      <Button
        disabled={notReady}
        isLoading={submitting}
        onClick={handlePayment}
        size="large"
        data-testid={dataTestId}
      >
        建立訂單並開啟 Telegram
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="telegram-payment-error-message"
      />
    </>
  )
}

const UsdtPaymentButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const paymentSession = cart.payment_collection?.payment_sessions?.find(
    (session) => isUsdtTrc20(session.provider_id),
  )
  const paymentConfirmed = paymentSession?.status === "authorized"

  const handlePayment = async () => {
    if (!paymentSession) {
      setErrorMessage("找不到 USDT-TRC20 付款工作階段。")
      return
    }

    setSubmitting(true)
    setErrorMessage(null)
    try {
      await createUsdtCheckoutCase({
        cartId: cart.id,
        paymentSessionId: paymentSession.id,
      })
      await placeOrder()
    } catch (error) {
      setErrorMessage(storefrontErrorMessage(error))
      setSubmitting(false)
    }
  }

  return (
    <>
      <Button
        disabled={notReady || !paymentSession || !paymentConfirmed}
        isLoading={submitting}
        onClick={handlePayment}
        size="large"
        data-testid={dataTestId}
      >
        {paymentConfirmed ? "確認訂單與 USDT 付款資料" : "請先完成鏈上交易核對"}
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="usdt-payment-error-message"
      />
    </>
  )
}

export default PaymentButton
