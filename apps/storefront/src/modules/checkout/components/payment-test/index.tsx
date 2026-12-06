import { Badge } from "@modules/common/components/ui"

const PaymentTest = ({ className }: { className?: string }) => {
  return (
    <Badge color="orange" className={className}>
      <span className="font-semibold">注意：</span>僅供測試使用。
    </Badge>
  )
}

export default PaymentTest
