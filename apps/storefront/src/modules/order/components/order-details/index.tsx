import { HttpTypes } from "@medusajs/types"
import { Text } from "@modules/common/components/ui"
import OrderReference from "@modules/order/components/order-reference"

type OrderDetailsProps = {
  order: HttpTypes.StoreOrder
  showStatus?: boolean
}

const OrderDetails = ({ order, showStatus }: OrderDetailsProps) => {
  const formatStatus = (str: string) => {
    const statusLabels: Record<string, string> = {
      not_fulfilled: "尚未出貨",
      partially_fulfilled: "部分出貨",
      fulfilled: "已出貨",
      partially_shipped: "部分配送中",
      shipped: "配送中",
      partially_delivered: "部分送達",
      delivered: "已送達",
      canceled: "已取消",
      not_paid: "尚未付款",
      awaiting: "等待付款",
      authorized: "已授權",
      partially_authorized: "部分授權",
      captured: "已付款",
      partially_captured: "部分付款",
      refunded: "已退款",
      partially_refunded: "部分退款",
      requires_action: "需要進一步操作",
    }

    return statusLabels[str] || "處理中"
  }

  return (
    <div>
      <Text>
        訂單確認資訊已寄至{" "}
        <span
          className="text-ui-fg-medium-plus font-semibold"
          data-testid="order-email"
        >
          {order.email}
        </span>
        。
      </Text>
      <Text className="mt-2">
        下單日期：{" "}
        <span data-testid="order-date">
          {new Date(order.created_at).toLocaleDateString("zh-TW")}
        </span>
      </Text>
      <OrderReference
        displayId={order.display_id}
        createdAt={order.created_at}
        orderId={order.id}
      />

      <div className="flex items-center text-compact-small gap-x-4 mt-4">
        {showStatus && (
          <>
            <Text>
              訂單狀態：{" "}
              <span className="text-ui-fg-subtle " data-testid="order-status">
                {formatStatus(order.fulfillment_status)}
              </span>
            </Text>
            <Text>
              付款狀態：{" "}
              <span
                className="text-ui-fg-subtle "
                sata-testid="order-payment-status"
              >
                {formatStatus(order.payment_status)}
              </span>
            </Text>
          </>
        )}
      </div>
    </div>
  )
}

export default OrderDetails
