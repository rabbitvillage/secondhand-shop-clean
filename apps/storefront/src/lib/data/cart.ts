"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import storefrontErrorMessage from "@lib/util/storefront-error-message"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeCartId,
  setCartId,
} from "./cookies"
import { getRegion } from "./regions"
import { getLocale } from "./locale-actions"
import { linkCheckoutCaseOrder } from "./checkout-case"
import {
  getTaiwanPostalCode,
  isTaiwanCity,
  normalizeTaiwanText,
} from "@modules/checkout/components/tw-address-assembler/taiwan-address-data"

/**
 * Retrieves a cart by its ID. If no ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to retrieve.
 * @returns The cart object if found, or null if not found.
 */
export async function retrieveCart(cartId?: string, fields?: string) {
  const id = cartId || (await getCartId())
  fields ??=
    "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name"

  if (!id) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("carts")),
  }

  return await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        fields,
      },
      headers,
      next,
      cache: "force-cache",
    })
    .then(({ cart }: { cart: HttpTypes.StoreCart }) => cart)
    .catch(() => null)
}

export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`找不到國家代碼 ${countryCode} 對應的銷售區域。`)
  }

  let cart = await retrieveCart(undefined, "id,region_id,currency_code")

  const headers = {
    ...(await getAuthHeaders()),
  }

  if (!cart) {
    const locale = await getLocale()
    const cartResp = await sdk.store.cart.create(
      { region_id: region.id, locale: locale || undefined },
      {},
      headers,
    )
    cart = cartResp.cart

    await setCartId(cart.id)

    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  }

  if (
    cart &&
    (cart.region_id !== region.id ||
      cart.currency_code !== region.currency_code)
  ) {
    const cartResp = await sdk.store.cart.update(
      cart.id,
      { region_id: region.id },
      {},
      headers,
    )
    cart = cartResp.cart

    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  }

  return cart
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("找不到可更新的保留清單，請先加入商品。")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, data, {}, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)

      return cart
    })
    .catch(medusaError)
}

export async function addToCart({
  variantId,
  quantity,
  countryCode,
}: {
  variantId: string
  quantity: number
  countryCode: string
}) {
  if (!variantId) {
    throw new Error("缺少商品款式編號，無法加入保留清單。")
  }

  const cart = await getOrSetCart(countryCode)

  if (!cart) {
    throw new Error("無法取得或建立保留清單。")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .createLineItem(
      cart.id,
      {
        variant_id: variantId,
        quantity,
      },
      {},
      headers,
    )
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

export async function updateLineItem({
  lineId,
  quantity,
}: {
  lineId: string
  quantity: number
}) {
  if (!lineId) {
    throw new Error("缺少清單品項編號，無法更新數量。")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("缺少保留清單編號，無法更新品項。")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .updateLineItem(cartId, lineId, { quantity }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

export async function deleteLineItem(lineId: string) {
  if (!lineId) {
    throw new Error("缺少清單品項編號，無法移除品項。")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("缺少保留清單編號，無法移除品項。")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .deleteLineItem(cartId, lineId, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

export async function setShippingMethod({
  cartId,
  shippingMethodId,
}: {
  cartId: string
  shippingMethodId: string
}) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .addShippingMethod(cartId, { option_id: shippingMethodId }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
    })
    .catch(medusaError)
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: HttpTypes.StoreInitializePaymentSession,
) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.payment
    .initiatePaymentSession(cart, data, {}, headers)
    .then(async (resp) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
      return resp
    })
    .catch(medusaError)
}

export async function applyPromotions(codes: string[]) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("找不到保留清單。")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, { promo_codes: codes }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

type CartAddressInput = Exclude<
  HttpTypes.StoreUpdateCart["shipping_address"],
  string | undefined
>

const getFormDataString = (formData: FormData, key: string) => {
  const value = formData.get(key)

  return typeof value === "string" ? value : ""
}

const getAddressInput = (
  formData: FormData,
  prefix: "shipping_address" | "billing_address",
): CartAddressInput => ({
  first_name: getFormDataString(formData, `${prefix}.first_name`),
  last_name: getFormDataString(formData, `${prefix}.last_name`),
  address_1: getFormDataString(formData, `${prefix}.address_1`),
  address_2: "",
  company: getFormDataString(formData, `${prefix}.company`),
  postal_code: getFormDataString(formData, `${prefix}.postal_code`),
  city: getFormDataString(formData, `${prefix}.city`),
  country_code: getFormDataString(formData, `${prefix}.country_code`),
  province: getFormDataString(formData, `${prefix}.province`),
  phone: getFormDataString(formData, `${prefix}.phone`),
})

export async function submitPromotionForm(
  currentState: unknown,
  formData: FormData,
) {
  const code = getFormDataString(formData, "code")

  try {
    await applyPromotions([code])
  } catch (error: unknown) {
    return storefrontErrorMessage(error, "無法套用優惠碼，請稍後再試。")
  }
}

// TODO: Pass a POJO instead of a form entity here
export async function setAddresses(currentState: unknown, formData: FormData) {
  let countryCode = ""

  try {
    if (!formData) {
      throw new Error("找不到地址表單資料。")
    }

    countryCode = getFormDataString(
      formData,
      "shipping_address.country_code",
    ).toLowerCase()

    const cartId = await getCartId()
    if (!cartId) {
      throw new Error("找不到可設定地址的保留清單。")
    }

    if (!countryCode) {
      throw new Error("請選擇配送國家或地區。")
    }

    const region = await getRegion(countryCode)
    if (!region) {
      throw new Error("目前尚未開放此國家或地區的配送。")
    }

    const currentCart = await retrieveCart(cartId, "id,region_id")
    if (!currentCart) {
      throw new Error("找不到可設定地址的保留清單。")
    }

    if (currentCart.region_id !== region.id) {
      await updateCart({ region_id: region.id })
    }

    const shippingAddress = getAddressInput(formData, "shipping_address")

    // 伺服器端驗證兜底：不信任前端 disabled 按鈕。
    // 這同時封住 hydration 完成前（漸進增強送出）與任何繞過前端閘門的路徑。
    const requiredShippingFields: Array<
      [keyof CartAddressInput, string]
    > = [
      ["first_name", "收件人名字"],
      ["last_name", "收件人姓氏"],
      ["address_1", "地址"],
      ["city", "城市或行政區"],
      ["postal_code", "郵遞區號"],
    ]
    const missingFields = requiredShippingFields.filter(
      ([key]) => !String(shippingAddress[key] ?? "").trim(),
    )
    if (missingFields.length) {
      throw new Error(
        `請完整填寫收件地址（缺少：${missingFields
          .map(([, label]) => label)
          .join("、")}）。`,
      )
    }

    // 台灣件的一致性檢查：縣市與行政區能對上官方資料表時，
    // 郵遞區號必須等於資料表推導值，防止偽造組合。
    // 傳統表單的自由輸入（對不上資料表）維持寬鬆，只受上方非空檢查約束。
    if (countryCode === "tw") {
      const provinceNormalized = normalizeTaiwanText(
        String(shippingAddress.province ?? ""),
      )
      const districtNormalized = normalizeTaiwanText(
        String(shippingAddress.city ?? ""),
      )
      if (isTaiwanCity(provinceNormalized)) {
        const expectedPostal = getTaiwanPostalCode(
          provinceNormalized,
          districtNormalized,
        )
        if (expectedPostal && expectedPostal !== shippingAddress.postal_code) {
          throw new Error("郵遞區號與所選縣市行政區不一致，請重新確認。")
        }
      }
    }

    const data: HttpTypes.StoreUpdateCart = {
      shipping_address: shippingAddress,
      email: getFormDataString(formData, "email"),
    }

    const sameAsBilling = formData.get("same_as_billing")
    if (sameAsBilling === "on") {
      data.billing_address = shippingAddress
    }

    if (sameAsBilling !== "on") {
      data.billing_address = getAddressInput(formData, "billing_address")
    }

    await updateCart(data)
  } catch (error: unknown) {
    return storefrontErrorMessage(error, "無法儲存地址，請確認後再試。")
  }

  redirect(`/${countryCode}/checkout?step=delivery`)
}

/**
 * Places an order for a cart. If no cart ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to place an order for.
 * @returns The cart object if the order was successful, or null if not.
 */
export async function placeOrder(cartId?: string) {
  const id = cartId || (await getCartId())

  if (!id) {
    throw new Error("找不到可建立訂單的保留清單。")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cartRes = await sdk.store.cart
    .complete(id, {}, headers)
    .then(async (cartRes) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
      return cartRes
    })
    .catch(medusaError)

  if (cartRes?.type === "order") {
    const countryCode =
      cartRes.order.shipping_address?.country_code?.toLowerCase()

    const orderCacheTag = await getCacheTag("orders")
    revalidateTag(orderCacheTag)

    await linkCheckoutCaseOrder({
      cartId: id,
      orderId: cartRes.order.id,
    })

    removeCartId()
    redirect(`/${countryCode}/order/${cartRes?.order.id}/confirmed`)
  }

  return cartRes.cart
}

/**
 * Updates the countrycode param and revalidates the regions cache
 * @param regionId
 * @param countryCode
 */
export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId()
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`找不到國家代碼 ${countryCode} 對應的銷售區域。`)
  }

  if (cartId) {
    await updateCart({ region_id: region.id })
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  }

  const regionCacheTag = await getCacheTag("regions")
  revalidateTag(regionCacheTag)

  const productsCacheTag = await getCacheTag("products")
  revalidateTag(productsCacheTag)

  redirect(`/${countryCode}${currentPath}`)
}

export async function listCartOptions() {
  const cartId = await getCartId()
  const headers = {
    ...(await getAuthHeaders()),
  }
  const next = {
    ...(await getCacheOptions("shippingOptions")),
  }

  return await sdk.client.fetch<{
    shipping_options: HttpTypes.StoreCartShippingOption[]
  }>("/store/shipping-options", {
    query: { cart_id: cartId },
    next,
    headers,
    cache: "force-cache",
  })
}
