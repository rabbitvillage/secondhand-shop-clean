"use client"

import { Button, Heading } from "@modules/common/components/ui"

import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"

type SummaryProps = {
  cart: HttpTypes.StoreCart
}

const Summary = ({ cart }: SummaryProps) => {
  return (
    <div className="flex flex-col gap-y-4">
      <Heading level="h2" className="text-[2rem] leading-[2.75rem]">
        保留清單
      </Heading>
      <p className="text-small-regular text-ui-fg-subtle">
        登入會員後即可填寫配送資料，選擇 Telegram 交易協助或 USDT（TRC20）鏈上付款。
      </p>
      <Divider />
      <CartTotals totals={cart} />
      <LocalizedClientLink
        href={"/checkout"}
        data-testid="checkout-button"
      >
        <Button className="w-full h-10">前往結帳</Button>
      </LocalizedClientLink>
    </div>
  )
}

export default Summary
