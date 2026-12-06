import { listCartShippingMethods } from "@lib/data/fulfillment"
import { listCartPaymentMethods } from "@lib/data/payment"
import { HttpTypes } from "@medusajs/types"
import Addresses from "@modules/checkout/components/addresses"
import CheckoutAssistance from "@modules/checkout/components/checkout-assistance"
import Payment from "@modules/checkout/components/payment"
import Review from "@modules/checkout/components/review"
import Shipping from "@modules/checkout/components/shipping"

export default async function CheckoutForm({
  cart,
  customer,
  regions,
  lastOrderAddress = null,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
  regions: HttpTypes.StoreRegion[]
  lastOrderAddress?: HttpTypes.StoreOrderAddress | null
}) {
  if (!cart) {
    return null
  }

  const shippingMethods = await listCartShippingMethods(cart.id)
  const paymentMethods = await listCartPaymentMethods(cart.region?.id ?? "")

  if (!shippingMethods || !paymentMethods) {
    return null
  }

  return (
    <div className="w-full grid grid-cols-1 gap-y-8">
      <Addresses
        cart={cart}
        customer={customer}
        regions={regions}
        lastOrderAddress={lastOrderAddress}
      />

      <Shipping cart={cart} availableShippingMethods={shippingMethods} />

      <Payment cart={cart} availablePaymentMethods={paymentMethods} />

      <Review cart={cart} />

      <CheckoutAssistance
        cartId={cart.id}
        ready={Boolean(
          cart.shipping_address?.address_1 &&
          cart.email &&
          (cart.shipping_methods?.length ?? 0) > 0,
        )}
      />
    </div>
  )
}
