import { HttpTypes } from "@medusajs/types"
import { Container } from "@modules/common/components/ui"
import Checkbox from "@modules/common/components/checkbox"
import Input from "@modules/common/components/input"
import { mapKeys } from "lodash"
import React, { useCallback, useEffect, useMemo, useState } from "react"
import AddressSelect from "../address-select"
import CountrySelect from "../country-select"
import TwAddressAssembler from "../tw-address-assembler"

const ADDRESS_MODE_STORAGE_KEY = "checkout-address-mode"

const ShippingAddress = ({
  customer,
  cart,
  regions,
  checked,
  onChange,
  lastOrderAddress = null,
  onCompleteChange,
  onModeChange,
}: {
  customer: HttpTypes.StoreCustomer | null
  cart: HttpTypes.StoreCart | null
  regions: HttpTypes.StoreRegion[]
  checked: boolean
  onChange: () => void
  lastOrderAddress?: HttpTypes.StoreOrderAddress | null
  onCompleteChange?: (complete: boolean) => void
  onModeChange?: (assemblerActive: boolean) => void
}) => {
  const [formData, setFormData] = useState<Record<string, string>>({
    "shipping_address.first_name": cart?.shipping_address?.first_name || "",
    "shipping_address.last_name": cart?.shipping_address?.last_name || "",
    "shipping_address.address_1": cart?.shipping_address?.address_1 || "",
    "shipping_address.company": cart?.shipping_address?.company || "",
    "shipping_address.postal_code": cart?.shipping_address?.postal_code || "",
    "shipping_address.city": cart?.shipping_address?.city || "",
    "shipping_address.country_code": cart?.shipping_address?.country_code || "",
    "shipping_address.province": cart?.shipping_address?.province || "",
    "shipping_address.phone": cart?.shipping_address?.phone || "",
    email: cart?.email || "",
  })

  // 台灣結帳預設走「活字地址」組裝器；傳統表單保留為逃生口。
  const isTaiwanCheckout = useMemo(
    () =>
      Boolean(
        cart?.region?.countries?.some((country) => country.iso_2 === "tw"),
      ),
    [cart?.region?.countries],
  )
  const [addressMode, setAddressMode] = useState<"assembler" | "classic">(
    "assembler",
  )

  useEffect(() => {
    try {
      if (
        window.localStorage.getItem(ADDRESS_MODE_STORAGE_KEY) === "classic"
      ) {
        setAddressMode("classic")
      }
    } catch {
      // localStorage 不可用時維持預設。
    }
  }, [])

  const switchAddressMode = useCallback(
    (mode: "assembler" | "classic") => {
      setAddressMode(mode)
      try {
        window.localStorage.setItem(ADDRESS_MODE_STORAGE_KEY, mode)
      } catch {
        // 儲存偏好失敗不影響切換。
      }
    },
    [],
  )

  const assemblerActive = isTaiwanCheckout && addressMode === "assembler"

  useEffect(() => {
    onModeChange?.(assemblerActive)
    // 傳統表單自帶 HTML required 驗證，完成度交還原生機制。
    if (!assemblerActive) {
      onCompleteChange?.(true)
    }
  }, [assemblerActive, onCompleteChange, onModeChange])

  const supportedCountryCodes = useMemo(
    () =>
      regions.flatMap(
        (region) => region.countries?.map((country) => country.iso_2) ?? [],
      ),
    [regions],
  )

  const supportedAddresses = useMemo(
    () =>
      customer?.addresses.filter(
        (address) =>
          address.country_code &&
          supportedCountryCodes.includes(address.country_code),
      ),
    [customer?.addresses, supportedCountryCodes],
  )

  const setFormAddress = (
    address?: HttpTypes.StoreCartAddress,
    email?: string,
  ) => {
    if (address) {
      setFormData((prevState: Record<string, string>) => ({
        ...prevState,
        "shipping_address.first_name": address?.first_name || "",
        "shipping_address.last_name": address?.last_name || "",
        "shipping_address.address_1": address?.address_1 || "",
        "shipping_address.company": address?.company || "",
        "shipping_address.postal_code": address?.postal_code || "",
        "shipping_address.city": address?.city || "",
        "shipping_address.country_code": address?.country_code || "",
        "shipping_address.province": address?.province || "",
        "shipping_address.phone": address?.phone || "",
      }))
    }

    if (email) {
      setFormData((prevState: Record<string, string>) => ({
        ...prevState,
        email: email,
      }))
    }
  }

  useEffect(() => {
    // Ensure cart is not null and has a shipping_address before setting form data
    if (cart && cart.shipping_address) {
      setFormAddress(cart?.shipping_address, cart?.email)
    }

    if (cart && !cart.email && customer?.email) {
      setFormAddress(undefined, customer.email)
    }
  }, [cart, customer?.email])

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLInputElement | HTMLSelectElement
    >,
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  if (assemblerActive) {
    return (
      <TwAddressAssembler
        customer={customer}
        cart={cart}
        lastOrderAddress={lastOrderAddress}
        onSwitchToClassic={() => switchAddressMode("classic")}
        onCompleteChange={(complete) => onCompleteChange?.(complete)}
      />
    )
  }

  return (
    <>
      {isTaiwanCheckout && (
        <button
          type="button"
          onClick={() => switchAddressMode("assembler")}
          className="mb-4 text-small-regular text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
          data-testid="tw-switch-assembler"
        >
          改用快速選填地址
        </button>
      )}
      {customer && (supportedAddresses?.length || 0) > 0 && (
        <Container className="mb-6 flex flex-col gap-y-4 p-5">
          <p className="text-small-regular">
            {`${customer.first_name}，要使用已儲存的地址嗎？`}
          </p>
          <AddressSelect
            addresses={supportedAddresses ?? []}
            addressInput={
              mapKeys(formData, (_, key) =>
                key.replace("shipping_address.", ""),
              ) as unknown as HttpTypes.StoreCartAddress
            }
            onSelect={setFormAddress}
          />
        </Container>
      )}
      <div className="grid grid-cols-2 gap-4">
        <Input
          label="名字"
          name="shipping_address.first_name"
          autoComplete="given-name"
          value={formData["shipping_address.first_name"]}
          onChange={handleChange}
          required
          data-testid="shipping-first-name-input"
        />
        <Input
          label="姓氏"
          name="shipping_address.last_name"
          autoComplete="family-name"
          value={formData["shipping_address.last_name"]}
          onChange={handleChange}
          required
          data-testid="shipping-last-name-input"
        />
        <Input
          label="地址"
          name="shipping_address.address_1"
          autoComplete="address-line1"
          value={formData["shipping_address.address_1"]}
          onChange={handleChange}
          required
          data-testid="shipping-address-input"
        />
        <Input
          label="公司"
          name="shipping_address.company"
          value={formData["shipping_address.company"]}
          onChange={handleChange}
          autoComplete="organization"
          data-testid="shipping-company-input"
        />
        <Input
          label="郵遞區號"
          name="shipping_address.postal_code"
          autoComplete="postal-code"
          value={formData["shipping_address.postal_code"]}
          onChange={handleChange}
          required
          data-testid="shipping-postal-code-input"
        />
        <Input
          label="城市／鄉鎮市區"
          name="shipping_address.city"
          autoComplete="address-level2"
          value={formData["shipping_address.city"]}
          onChange={handleChange}
          required
          data-testid="shipping-city-input"
        />
        <CountrySelect
          name="shipping_address.country_code"
          autoComplete="country"
          region={cart?.region}
          regions={regions}
          value={formData["shipping_address.country_code"]}
          onChange={handleChange}
          required
          data-testid="shipping-country-select"
        />
        <Input
          label="縣市／州"
          name="shipping_address.province"
          autoComplete="address-level1"
          value={formData["shipping_address.province"]}
          onChange={handleChange}
          data-testid="shipping-province-input"
        />
      </div>
      <div className="my-8">
        <Checkbox
          label="帳單地址與配送地址相同"
          name="same_as_billing"
          checked={checked}
          onChange={onChange}
          data-testid="billing-address-checkbox"
        />
      </div>
      <div className="grid grid-cols-2 gap-4 mb-4">
        <Input
          label="電子信箱"
          name="email"
          type="email"
          title="請輸入有效的電子信箱。"
          autoComplete="email"
          value={formData.email}
          onChange={handleChange}
          required
          data-testid="shipping-email-input"
        />
        <Input
          label="電話"
          name="shipping_address.phone"
          autoComplete="tel"
          value={formData["shipping_address.phone"]}
          onChange={handleChange}
          data-testid="shipping-phone-input"
        />
      </div>
    </>
  )
}

export default ShippingAddress
