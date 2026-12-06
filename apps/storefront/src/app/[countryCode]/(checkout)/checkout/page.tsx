import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { retrieveLastShippingAddress } from "@lib/data/orders"
import { listRegions } from "@lib/data/regions"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import CheckoutForm from "@modules/checkout/templates/checkout-form"
import CheckoutSummary from "@modules/checkout/templates/checkout-summary"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Button, Heading, Text } from "@modules/common/components/ui"
import { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "結帳",
}

type CheckoutProps = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ step?: string }>
}

export default async function Checkout({
  params,
  searchParams,
}: CheckoutProps) {
  const cart = await retrieveCart()

  if (!cart) {
    return notFound()
  }

  const [customer, regions, { countryCode }, { step }] = await Promise.all([
    retrieveCustomer(),
    listRegions(),
    params,
    searchParams,
  ])

  if (!customer) {
    return (
      <div className="content-container py-16 max-w-2xl">
        <Heading level="h1" className="text-3xl leading-10 mb-3">
          請先登入會員
        </Heading>
        <Text className="text-ui-fg-subtle mb-6">
          訂單、Telegram 交易核對、付款來源與配送紀錄都必須綁定會員。
        </Text>
        <div className="flex gap-3">
          <LocalizedClientLink href="/account">
            <Button variant="primary">登入或註冊會員</Button>
          </LocalizedClientLink>
          <LocalizedClientLink href="/cart">
            <Button variant="secondary">回到保留清單</Button>
          </LocalizedClientLink>
        </div>
      </div>
    )
  }

  const profileComplete = Boolean(
    customer.first_name?.trim() &&
    customer.last_name?.trim() &&
    customer.email?.trim() &&
    customer.phone?.trim(),
  )

  if (!profileComplete) {
    return (
      <div className="content-container py-16 max-w-2xl">
        <Heading level="h1" className="text-3xl leading-10 mb-3">
          請先補齊最低交易資料
        </Heading>
        <Text className="text-ui-fg-subtle mb-6">
          需要名字、姓氏、電子信箱與電話；配送地址會在下一步填寫並可保存到會員地址。
        </Text>
        <LocalizedClientLink href="/account/profile">
          <Button variant="primary">前往會員資料</Button>
        </LocalizedClientLink>
      </div>
    )
  }

  if (!step) {
    const nextStep = !cart.shipping_address?.address_1
      ? "address"
      : (cart.shipping_methods?.length ?? 0) === 0
        ? "delivery"
        : (cart.payment_collection?.payment_sessions?.length ?? 0) === 0
          ? "payment"
          : "review"
    redirect(`/${countryCode}/checkout?step=${nextStep}`)
  }

  // 只在地址步驟需要「上次收件地址」；唯讀查詢，失敗回 null 不阻擋結帳。
  const lastOrderAddress =
    step === "address" ? await retrieveLastShippingAddress() : null

  return (
    <PaymentWrapper cart={cart}>
      <div className="grid grid-cols-1 small:grid-cols-[1fr_416px] content-container gap-x-40 py-12">
        <div>
          <Heading level="h1" className="text-3xl leading-10 mb-8">
            完成訂單
          </Heading>
          <CheckoutForm
            cart={cart}
            customer={customer}
            regions={regions}
            lastOrderAddress={lastOrderAddress}
          />
        </div>
        <CheckoutSummary cart={cart} />
      </div>
    </PaymentWrapper>
  )
}
