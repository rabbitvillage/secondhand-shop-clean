"use client"

import { HttpTypes } from "@medusajs/types"
import { clx } from "@modules/common/components/ui"
import React, { useEffect, useMemo, useRef, useState } from "react"
import { flushSync } from "react-dom"
import {
  METRO_DISTRICT_ZONES,
  SIX_MUNICIPALITIES,
  TAIWAN_CITIES,
  TaiwanCity,
  getTaiwanDistricts,
  getTaiwanPostalCode,
  isTaiwanCity,
  normalizeTaiwanText,
  parseTaiwanAddress,
} from "./taiwan-address-data"

/**
 * 活字地址：以「一行可直接點選修改的地址」為核心的台灣收件地址組裝器。
 *
 * - 郵遞區號永遠自動推導，使用者不輸入。
 * - 鍵盤只保留給街道門牌一欄；其餘全部點選完成。
 * - 回購客由伺服器端帶入上次收件地址，進頁即組裝完成。
 * - 表單契約不變：所有值以 hidden input 用既有 shipping_address.* 欄位名送出，
 *   仍走 addresses/index.tsx 的 setAddresses server action。
 */

/** 寬鬆地址形狀：cart 地址欄位是 string|undefined、customer 地址是 string|null，一併涵蓋。 */
type AddressLike =
  | {
      first_name?: string | null
      last_name?: string | null
      address_1?: string | null
      city?: string | null
      province?: string | null
      postal_code?: string | null
      country_code?: string | null
      phone?: string | null
    }
  | null
  | undefined

type ResolvedTwAddress = {
  province: TaiwanCity
  district: string
  postal: string
  street: string
}

type PrefillSource = "cart" | "last_order" | "saved" | null

type Panel = "city" | "district" | null

const STREET_UNIT_KEYS = ["路", "街", "段", "巷", "弄", "號", "樓", "之"]

/** 三個特殊投遞區暫不提供配送。 */
const UNDELIVERABLE_DISTRICTS = new Set(["釣魚臺列嶼", "東沙群島", "南沙群島"])

const resolveTwAddress = (address: AddressLike): ResolvedTwAddress | null => {
  if (!address) {
    return null
  }
  if (address.country_code && address.country_code.toLowerCase() !== "tw") {
    return null
  }

  const provinceRaw = normalizeTaiwanText(address.province || "")
  const cityRaw = normalizeTaiwanText(address.city || "")

  let province: TaiwanCity | null = null
  if (isTaiwanCity(provinceRaw)) {
    province = provinceRaw
  } else if (isTaiwanCity(cityRaw)) {
    // 舊資料可能把縣市塞在 city 欄。
    province = cityRaw
  }
  if (!province) {
    return null
  }

  const districts = getTaiwanDistricts(province)
  const district =
    districts.find((item) => item.name === cityRaw) ??
    districts.find((item) => item.name === provinceRaw) ??
    null
  if (!district || UNDELIVERABLE_DISTRICTS.has(district.name)) {
    return null
  }

  const street = (address.address_1 || "").trim()
  if (!street) {
    return null
  }

  return {
    province,
    district: district.name,
    postal: district.postalCode,
    street,
  }
}

const TwAddressAssembler = ({
  customer,
  cart,
  lastOrderAddress,
  onSwitchToClassic,
  onCompleteChange,
}: {
  customer: HttpTypes.StoreCustomer | null
  cart: HttpTypes.StoreCart | null
  lastOrderAddress: HttpTypes.StoreOrderAddress | null
  onSwitchToClassic: () => void
  onCompleteChange: (complete: boolean) => void
}) => {
  const prefill = useMemo((): {
    address: ResolvedTwAddress | null
    source: PrefillSource
  } => {
    const fromCart = resolveTwAddress(cart?.shipping_address)
    if (fromCart) {
      return { address: fromCart, source: "cart" }
    }
    const fromLastOrder = resolveTwAddress(lastOrderAddress)
    if (fromLastOrder) {
      return { address: fromLastOrder, source: "last_order" }
    }
    const savedAddresses = customer?.addresses ?? []
    const savedDefault =
      savedAddresses.find(
        (item) => item.is_default_shipping && resolveTwAddress(item),
      ) ?? savedAddresses.find((item) => resolveTwAddress(item))
    const fromSaved = resolveTwAddress(savedDefault)
    if (fromSaved) {
      return { address: fromSaved, source: "saved" }
    }
    return { address: null, source: null }
    // 僅初始化一次；後續由使用者操作驅動。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [province, setProvince] = useState<TaiwanCity | null>(
    prefill.address?.province ?? null,
  )
  const [district, setDistrict] = useState<string | null>(
    prefill.address?.district ?? null,
  )
  const [postal, setPostal] = useState<string>(prefill.address?.postal ?? "")
  const [street, setStreet] = useState<string>(prefill.address?.street ?? "")
  const [panel, setPanel] = useState<Panel>(
    prefill.address ? null : "city",
  )
  const [announcement, setAnnouncement] = useState("")
  const [pasteMessage, setPasteMessage] = useState<string | null>(null)
  const [clipboardSupported, setClipboardSupported] = useState(false)
  const [editingRecipient, setEditingRecipient] = useState(false)

  const [recipient, setRecipient] = useState({
    first_name:
      cart?.shipping_address?.first_name || customer?.first_name || "",
    last_name: cart?.shipping_address?.last_name || customer?.last_name || "",
    phone: cart?.shipping_address?.phone || customer?.phone || "",
    email: cart?.email || customer?.email || "",
  })

  const streetInputRef = useRef<HTMLInputElement>(null)
  // 面板容器可程式聚焦：開啟選盤時把鍵盤焦點帶進來，避免原觸發鈕卸載後焦點掉回 body。
  const panelRef = useRef<HTMLDivElement>(null)

  const openPanel = (which: Exclude<Panel, null>) => {
    // flushSync 讓面板在同一手勢內掛載完成，接著才能聚焦。
    flushSync(() => {
      setPanel(which)
    })
    panelRef.current?.focus()
  }

  useEffect(() => {
    setClipboardSupported(
      typeof navigator !== "undefined" &&
        Boolean(navigator.clipboard?.readText),
    )
  }, [])

  const complete = Boolean(
    province &&
      district &&
      postal &&
      street.trim() &&
      recipient.first_name.trim() &&
      recipient.last_name.trim() &&
      // hidden input 不經過原生 type=email 驗證，這裡自行把關格式。
      /^\S+@\S+\.\S+$/.test(recipient.email.trim()),
  )

  useEffect(() => {
    onCompleteChange(complete)
  }, [complete, onCompleteChange])

  const selectProvince = (city: TaiwanCity) => {
    if (city === province) {
      openPanel("district")
      return
    }
    flushSync(() => {
      setProvince(city)
      // 換縣市：行政區與郵遞區號失效，街道門牌保留。
      setDistrict(null)
      setPostal("")
      setPanel("district")
      setPasteMessage(null)
    })
    setAnnouncement(`已選擇${city}，原行政區與郵遞區號已清除，請選擇行政區`)
    panelRef.current?.focus()
  }

  const selectDistrict = (name: string) => {
    if (!province) {
      return
    }
    const code = getTaiwanPostalCode(province, name)
    // flushSync 讓街道欄位在同一個使用者手勢內完成掛載與聚焦，
    // iOS 只允許手勢鏈內喚起鍵盤。
    flushSync(() => {
      setDistrict(name)
      setPostal(code)
      setPanel(null)
    })
    setAnnouncement(`郵遞區號 ${code} 已自動帶入`)
    streetInputRef.current?.focus()
  }

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText()
      const parsed = text ? parseTaiwanAddress(text) : null
      if (parsed && UNDELIVERABLE_DISTRICTS.has(parsed.district)) {
        setPasteMessage(
          `${parsed.city}${parsed.district}暫不提供配送，請改選其他收件地址。`,
        )
        setPanel(province ? panel ?? "city" : "city")
        return
      }
      if (!parsed) {
        setPasteMessage("沒有讀到完整地址，直接點選縣市就好。")
        setPanel(province ? panel ?? "city" : "city")
        return
      }
      flushSync(() => {
        setProvince(parsed.city)
        setDistrict(parsed.district)
        setPostal(parsed.postalCode)
        setStreet(parsed.addressLine)
        setPanel(null)
        setPasteMessage(null)
      })
      setAnnouncement(
        `已整理貼上的地址，郵遞區號 ${parsed.postalCode} 已自動帶入`,
      )
      const input = streetInputRef.current
      if (input) {
        input.focus()
        const end = input.value.length
        input.setSelectionRange(end, end)
      }
    } catch {
      setPasteMessage("這個瀏覽器不允許讀取剪貼簿，直接點選縣市就好。")
    }
  }

  const insertStreetUnit = (unit: string) => {
    const input = streetInputRef.current
    if (!input) {
      return
    }
    const start = input.selectionStart ?? input.value.length
    const end = input.selectionEnd ?? input.value.length
    const next = input.value.slice(0, start) + unit + input.value.slice(end)
    setStreet(next)
    requestAnimationFrame(() => {
      input.focus()
      const caret = start + unit.length
      input.setSelectionRange(caret, caret)
    })
  }

  const recipientSummary = [
    `${recipient.last_name}${recipient.first_name}`.trim(),
    recipient.phone.trim(),
  ]
    .filter(Boolean)
    .join(" · ")

  const nonMetroCities = TAIWAN_CITIES.filter(
    (city) => !(SIX_MUNICIPALITIES as readonly TaiwanCity[]).includes(city),
  )

  const districtZones = province ? METRO_DISTRICT_ZONES[province] : undefined
  const districts = province ? getTaiwanDistricts(province) : []

  const tokenButtonClass =
    "ui-pressable inline-flex items-center rounded-rounded border px-3 py-2 text-small-regular transition-colors"

  const chipClass =
    "ui-pressable flex items-center justify-center rounded-rounded border border-ui-border-base bg-ui-bg-subtle px-2 py-3 text-small-regular text-ui-fg-base hover:border-ui-border-interactive"

  return (
    <div data-testid="tw-address-assembler">
      {/* 表單契約：全部值走 hidden input，欄位名與傳統表單一致 */}
      <input type="hidden" name="shipping_address.first_name" value={recipient.first_name} />
      <input type="hidden" name="shipping_address.last_name" value={recipient.last_name} />
      <input type="hidden" name="shipping_address.phone" value={recipient.phone} />
      <input type="hidden" name="email" value={recipient.email} />
      {/* 保留購物車上既有的公司欄位值，組裝器不提供編輯但也不抹除。 */}
      <input
        type="hidden"
        name="shipping_address.company"
        value={cart?.shipping_address?.company || ""}
      />
      <input type="hidden" name="shipping_address.country_code" value="tw" />
      <input type="hidden" name="shipping_address.province" value={province ?? ""} />
      <input type="hidden" name="shipping_address.city" value={district ?? ""} />
      <input type="hidden" name="shipping_address.postal_code" value={postal} />
      <input type="hidden" name="shipping_address.address_1" value={street} />
      <input type="hidden" name="same_as_billing" value="on" />

      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {prefill.source === "last_order" && (
        <p
          className="mb-3 text-small-regular text-ui-fg-subtle"
          data-testid="tw-address-prefill-hint"
        >
          已帶入上次收件地址，確認無誤就能直接繼續。
        </p>
      )}
      {prefill.source === "saved" && (
        <p className="mb-3 text-small-regular text-ui-fg-subtle">
          已帶入你儲存的地址，確認無誤就能直接繼續。
        </p>
      )}

      {/* 活字地址列：每一塊都可以直接點回去改 */}
      <div
        className="mb-4 flex flex-wrap items-center gap-2 rounded-large border border-ui-border-base bg-white p-4 shadow-elevation-card-rest"
        data-testid="tw-address-line"
      >
        <button
          type="button"
          onClick={() => openPanel("city")}
          aria-expanded={panel === "city"}
          aria-label={province ? `縣市：${province}，點選修改` : "選擇縣市"}
          className={clx(
            tokenButtonClass,
            province
              ? "border-ui-border-base bg-ui-bg-subtle text-ui-fg-base motion-safe:animate-tw-token"
              : "border-dashed border-ui-border-strong text-ui-fg-muted",
            panel === "city" && "border-ui-border-interactive",
          )}
          data-testid="tw-token-city"
        >
          {province ?? "縣市"}
        </button>
        <button
          type="button"
          onClick={() => province && openPanel("district")}
          disabled={!province}
          aria-expanded={panel === "district"}
          aria-label={
            district ? `行政區：${district}，點選修改` : "選擇行政區"
          }
          className={clx(
            tokenButtonClass,
            district
              ? "border-ui-border-base bg-ui-bg-subtle text-ui-fg-base motion-safe:animate-tw-token"
              : "border-dashed border-ui-border-strong text-ui-fg-muted disabled:opacity-50",
            panel === "district" && "border-ui-border-interactive",
          )}
          data-testid="tw-token-district"
        >
          {district ?? "行政區"}
        </button>
        {postal ? (
          <span
            key={postal}
            className="inline-flex items-center rounded-rounded border border-ui-border-strong px-2.5 py-2 font-mono text-small-regular tabular-nums text-ui-fg-base motion-safe:animate-tw-stamp"
            data-testid="tw-token-postal"
          >
            <span className="sr-only">郵遞區號（自動帶入）</span>
            {postal}
          </span>
        ) : (
          <span className="inline-flex items-center rounded-rounded border border-dashed border-ui-border-strong px-2.5 py-1.5 text-small-regular text-ui-fg-muted">
            郵遞區號自動帶入
          </span>
        )}
        {district && street.trim() && panel === null ? (
          <button
            type="button"
            onClick={() => {
              streetInputRef.current?.focus()
            }}
            aria-label={`街道門牌：${street}，點選修改`}
            className={clx(
              tokenButtonClass,
              "border-ui-border-base bg-ui-bg-subtle text-ui-fg-base motion-safe:animate-tw-token",
            )}
            data-testid="tw-token-street"
          >
            {street}
          </button>
        ) : null}
      </div>

      {/* 貼上完整地址：次快路徑，選盤開著時常駐 */}
      {panel !== null && (
        <div className="mb-4">
          {clipboardSupported && (
            <button
              type="button"
              onClick={handlePaste}
              className="ui-pressable-subtle w-full rounded-rounded border border-ui-border-base px-4 py-3 text-left text-small-regular text-ui-fg-base hover:border-ui-border-interactive"
              data-testid="tw-paste-button"
            >
              貼上完整地址
              <span className="block text-xsmall-regular text-ui-fg-muted">
                從對話紀錄複製來的也可以，會自動整理成欄位。
              </span>
            </button>
          )}
          {pasteMessage && (
            <p
              className="mt-2 text-small-regular text-ui-fg-muted"
              role="status"
              data-testid="tw-paste-message"
            >
              {pasteMessage}
            </p>
          )}
        </div>
      )}

      {/* 縣市盤：六都大卡＋16 縣市緊湊格，一屏掃視 */}
      {panel === "city" && (
        <div
          ref={panelRef}
          tabIndex={-1}
          role="group"
          aria-label="選擇縣市"
          className="mb-4 outline-none motion-safe:animate-tw-panel"
          data-testid="tw-city-panel"
        >
          <div className="mb-2 grid grid-cols-2 gap-2 small:grid-cols-3">
            {SIX_MUNICIPALITIES.map((city, index) => (
              <button
                key={city}
                type="button"
                onClick={() => selectProvince(city)}
                aria-pressed={province === city}
                style={{ animationDelay: `${index * 24}ms` }}
                className={clx(
                  chipClass,
                  "py-4 text-base-regular motion-safe:animate-tw-token motion-safe:[animation-fill-mode:both]",
                  province === city &&
                    "border-ui-border-interactive text-ui-fg-interactive",
                )}
                data-testid={`tw-city-${city}`}
              >
                {city}
              </button>
            ))}
          </div>
          <p className="mb-2 mt-3 text-xsmall-regular text-ui-fg-muted">
            其他縣市
          </p>
          <div className="grid grid-cols-3 gap-2 small:grid-cols-4">
            {nonMetroCities.map((city, index) => (
              <button
                key={city}
                type="button"
                onClick={() => selectProvince(city)}
                aria-pressed={province === city}
                style={{ animationDelay: `${120 + index * 12}ms` }}
                className={clx(
                  chipClass,
                  "motion-safe:animate-tw-token motion-safe:[animation-fill-mode:both]",
                  province === city &&
                    "border-ui-border-interactive text-ui-fg-interactive",
                )}
                data-testid={`tw-city-${city}`}
              >
                {city}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 行政區盤：六都以方位分節，其他縣市依郵遞區號排序 */}
      {panel === "district" && province && (
        <div
          ref={panelRef}
          tabIndex={-1}
          role="group"
          aria-label={`選擇${province}的行政區`}
          className="mb-4 outline-none motion-safe:animate-tw-panel"
          data-testid="tw-district-panel"
        >
          <div className="mb-2 flex items-baseline justify-between">
            <p className="text-base-regular text-ui-fg-base">
              {province}的哪一區？
            </p>
            <button
              type="button"
              onClick={() => setPanel("city")}
              className="text-small-regular text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
              data-testid="tw-back-to-city"
            >
              重選縣市
            </button>
          </div>
          {districtZones ? (
            districtZones.map((zone) => (
              <div key={zone.id} className="mb-3">
                <p className="mb-1.5 text-xsmall-regular text-ui-fg-muted">
                  {zone.label}
                </p>
                <div className="grid grid-cols-3 gap-2 small:grid-cols-4">
                  {zone.districts.map((name) => {
                    const undeliverable = UNDELIVERABLE_DISTRICTS.has(name)
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => selectDistrict(name)}
                        disabled={undeliverable}
                        aria-pressed={district === name}
                        className={clx(
                          chipClass,
                          undeliverable &&
                            "cursor-not-allowed opacity-40 hover:border-ui-border-base",
                          district === name &&
                            "border-ui-border-interactive text-ui-fg-interactive",
                        )}
                        data-testid={`tw-district-${name}`}
                      >
                        {name}
                        {undeliverable && (
                          <span className="sr-only">（暫不配送）</span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))
          ) : (
            <div className="grid grid-cols-3 gap-2 small:grid-cols-4">
              {districts.map((item) => {
                const undeliverable = UNDELIVERABLE_DISTRICTS.has(item.name)
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => selectDistrict(item.name)}
                    disabled={undeliverable}
                    aria-pressed={district === item.name}
                    className={clx(
                      chipClass,
                      undeliverable &&
                        "cursor-not-allowed opacity-40 hover:border-ui-border-base",
                      district === item.name &&
                        "border-ui-border-interactive text-ui-fg-interactive",
                    )}
                    data-testid={`tw-district-${item.name}`}
                  >
                    {item.name}
                    {undeliverable && (
                      <span className="sr-only">（暫不配送）</span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* 街道門牌：唯一的鍵盤，配上單位快捷列 */}
      {province && district && (
        <div className="mb-4" data-testid="tw-street-section">
          <label
            htmlFor="tw-street-input"
            className="mb-1.5 block text-small-regular text-ui-fg-subtle"
          >
            街道與門牌（含樓層）
          </label>
          <input
            id="tw-street-input"
            ref={streetInputRef}
            type="text"
            value={street}
            onChange={(event) => setStreet(event.target.value)}
            autoComplete="address-line1"
            enterKeyHint="done"
            placeholder="例：忠孝東路四段 216 巷 32 號 5 樓"
            className="h-12 w-full rounded-rounded border border-ui-border-base px-3 text-base text-ui-fg-base placeholder:text-ui-fg-muted focus:border-ui-border-interactive focus:outline-none"
            data-testid="tw-street-input"
          />
          <div
            className="mt-2 flex flex-wrap gap-1.5"
            role="group"
            aria-label="快速插入單位字"
          >
            {STREET_UNIT_KEYS.map((unit) => (
              <button
                key={unit}
                type="button"
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => insertStreetUnit(unit)}
                className="ui-pressable rounded-rounded border border-ui-border-base bg-ui-bg-subtle px-3.5 py-2 text-small-regular text-ui-fg-subtle hover:border-ui-border-interactive"
                data-testid={`tw-unit-${unit}`}
              >
                {unit}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 收件人：預設沿用會員資料，展開才能改 */}
      <div className="mb-2 rounded-rounded border border-ui-border-base p-4">
        <div className="flex items-center justify-between gap-3">
          <p
            className="text-small-regular text-ui-fg-base"
            data-testid="tw-recipient-summary"
          >
            收件人：{recipientSummary || "尚未填寫"}
            <span className="block text-xsmall-regular text-ui-fg-muted">
              {recipient.email}
            </span>
          </p>
          <button
            type="button"
            onClick={() => setEditingRecipient((value) => !value)}
            className="text-small-regular text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
            data-testid="tw-recipient-edit"
          >
            {editingRecipient ? "完成" : "編輯"}
          </button>
        </div>
        {editingRecipient && (
          <div className="mt-3 grid grid-cols-2 gap-3 motion-safe:animate-tw-panel">
            <label className="block">
              <span className="mb-1 block text-xsmall-regular text-ui-fg-muted">
                姓氏
              </span>
              <input
                type="text"
                value={recipient.last_name}
                autoComplete="family-name"
                onChange={(event) =>
                  setRecipient((prev) => ({
                    ...prev,
                    last_name: event.target.value,
                  }))
                }
                className="h-10 w-full rounded-rounded border border-ui-border-base px-3 text-base focus:border-ui-border-interactive focus:outline-none"
                data-testid="tw-recipient-last-name"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xsmall-regular text-ui-fg-muted">
                名字
              </span>
              <input
                type="text"
                value={recipient.first_name}
                autoComplete="given-name"
                onChange={(event) =>
                  setRecipient((prev) => ({
                    ...prev,
                    first_name: event.target.value,
                  }))
                }
                className="h-10 w-full rounded-rounded border border-ui-border-base px-3 text-base focus:border-ui-border-interactive focus:outline-none"
                data-testid="tw-recipient-first-name"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xsmall-regular text-ui-fg-muted">
                電話
              </span>
              <input
                type="tel"
                value={recipient.phone}
                autoComplete="tel"
                onChange={(event) =>
                  setRecipient((prev) => ({
                    ...prev,
                    phone: event.target.value,
                  }))
                }
                className="h-10 w-full rounded-rounded border border-ui-border-base px-3 text-base focus:border-ui-border-interactive focus:outline-none"
                data-testid="tw-recipient-phone"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xsmall-regular text-ui-fg-muted">
                電子信箱
              </span>
              <input
                type="email"
                value={recipient.email}
                autoComplete="email"
                onChange={(event) =>
                  setRecipient((prev) => ({
                    ...prev,
                    email: event.target.value,
                  }))
                }
                className="h-10 w-full rounded-rounded border border-ui-border-base px-3 text-base focus:border-ui-border-interactive focus:outline-none"
                data-testid="tw-recipient-email"
              />
            </label>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onSwitchToClassic}
        className="text-small-regular text-ui-fg-muted underline-offset-2 hover:text-ui-fg-subtle hover:underline"
        data-testid="tw-switch-classic"
      >
        改用傳統表單填寫
      </button>
    </div>
  )
}

export default TwAddressAssembler
