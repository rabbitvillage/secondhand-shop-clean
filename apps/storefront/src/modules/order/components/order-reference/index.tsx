"use client"

import { formatPublicOrderReference } from "@lib/util/order-reference"
import { Button, Text } from "@modules/common/components/ui"
import { useState } from "react"

type OrderReferenceProps = {
  displayId?: number | string
  createdAt: string | Date
  orderId: string
}

const OrderReference = ({
  displayId,
  createdAt,
  orderId,
}: OrderReferenceProps) => {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">(
    "idle",
  )
  const reference =
    displayId === undefined
      ? orderId
      : formatPublicOrderReference({ displayId, createdAt })

  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(reference)
      setCopyStatus("copied")
    } catch {
      setCopyStatus("error")
    }
  }

  return (
    <div className="mt-4 rounded-rounded border border-ui-border-base bg-ui-bg-subtle p-4">
      <Text className="text-small-regular text-ui-fg-subtle">
        您的訂單編號
      </Text>
      <div className="mt-2 flex flex-col items-start gap-3 small:flex-row small:items-center small:justify-between">
        <Text
          className="break-all font-mono text-lg font-semibold text-ui-fg-base"
          data-testid="order-id"
        >
          {reference}
        </Text>
        <Button
          type="button"
          variant="secondary"
          size="small"
          onClick={copyReference}
          data-testid="copy-order-id"
        >
          {copyStatus === "copied" ? "已複製" : "複製訂單編號"}
        </Button>
      </div>
      {copyStatus === "error" && (
        <Text className="mt-2 text-small-regular text-ui-fg-error">
          無法自動複製，請長按或選取上方編號。
        </Text>
      )}
    </div>
  )
}

export default OrderReference
