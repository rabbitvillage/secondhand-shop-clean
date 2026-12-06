"use client"

import Back from "@modules/common/icons/back"
import FastDelivery from "@modules/common/icons/fast-delivery"
import Refresh from "@modules/common/icons/refresh"

import Accordion from "./accordion"
import { HttpTypes } from "@medusajs/types"

type ProductTabsProps = {
  product: HttpTypes.StoreProduct
  locale?: string | null
}

const ProductTabs = ({ product, locale }: ProductTabsProps) => {
  const tabs = [
    {
      label: "商品細節",
      component: <ProductInfoTab product={product} locale={locale} />,
    },
    {
      label: "購買與寄送",
      component: <ShippingInfoTab />,
    },
  ]

  return (
    <div className="w-full">
      <Accordion type="multiple">
        {tabs.map((tab, i) => (
          <Accordion.Item
            key={i}
            title={tab.label}
            headingSize="medium"
            value={tab.label}
          >
            {tab.component}
          </Accordion.Item>
        ))}
      </Accordion>
    </div>
  )
}

const ProductInfoTab = ({ product, locale }: ProductTabsProps) => {
  const metadata = product.metadata || {}
  const normalizedLocale = locale?.toLowerCase().replace("_", "-") || ""
  const useSimplifiedChinese =
    normalizedLocale.includes("hans") ||
    normalizedLocale === "zh-cn" ||
    normalizedLocale.startsWith("zh-cn-") ||
    normalizedLocale === "zh-sg" ||
    normalizedLocale.startsWith("zh-sg-")
  const dynamicAttributes = Array.isArray(metadata.product_attributes)
    ? metadata.product_attributes.filter(
        (attribute): attribute is {
          id: string
          label_zh_hant: string
          label_zh_hans?: string
          value?: string
          values?: string[]
        } =>
          Boolean(
            attribute &&
              typeof attribute === "object" &&
              typeof attribute.id === "string" &&
              typeof attribute.label_zh_hant === "string"
          )
      )
    : []
  const readMetadata = (key: string) => {
    const value = metadata[key]

    if (Array.isArray(value)) {
      return value.join(" / ")
    }

    if (typeof value === "string" || typeof value === "number") {
      return String(value)
    }

    return "-"
  }

  return (
    <div className="text-small-regular py-8">
      {dynamicAttributes.length ? (
        <div className="grid grid-cols-1 gap-x-8 gap-y-4 small:grid-cols-2">
          {dynamicAttributes.map((attribute) => (
            <div key={attribute.id}>
              <span className="font-semibold">
                {useSimplifiedChinese
                  ? attribute.label_zh_hans || attribute.label_zh_hant
                  : attribute.label_zh_hant}
              </span>
              <p>
                {Array.isArray(attribute.values) && attribute.values.length
                  ? attribute.values.join(" / ")
                  : attribute.value || "-"}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-8">
          <div className="flex flex-col gap-y-4">
            <div>
              <span className="font-semibold">商品狀況</span>
              <p>{readMetadata("condition")}</p>
            </div>
            <div>
              <span className="font-semibold">平量尺寸</span>
              <p>{readMetadata("measurements")}</p>
            </div>
            <div>
              <span className="font-semibold">型別</span>
              <p>{product.type ? product.type.value : "留空，待規劃"}</p>
            </div>
          </div>
          <div className="flex flex-col gap-y-4">
            <div>
              <span className="font-semibold">品牌</span>
              <p>{readMetadata("brand")}</p>
            </div>
            <div>
              <span className="font-semibold">顏色</span>
              <p>{readMetadata("color")}</p>
            </div>
            <div>
              <span className="font-semibold">瑕疵說明</span>
              <p>{readMetadata("flaws")}</p>
            </div>
            <div>
              <span className="font-semibold">來源備註</span>
              <p>{readMetadata("source_note")}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const ShippingInfoTab = () => {
  return (
    <div className="text-small-regular py-8">
      <div className="grid grid-cols-1 gap-y-8">
        <div className="flex items-start gap-x-2">
          <FastDelivery />
          <div>
            <span className="font-semibold">先保留，再確認</span>
            <p className="max-w-sm">
              加入保留清單後，請登入會員並選擇 Telegram 交易協助或
              USDT（TRC20）鏈上付款。
            </p>
          </div>
        </div>
        <div className="flex items-start gap-x-2">
          <Refresh />
          <div>
            <span className="font-semibold">貼身私物</span>
            <p className="max-w-sm">
              每件貼身私物只有一件，商品細節以照片、商品狀況、平量與瑕疵說明為準。
            </p>
          </div>
        </div>
        <div className="flex items-start gap-x-2">
          <Back />
          <div>
            <span className="font-semibold">寄送方式待確認</span>
            <p className="max-w-sm">
              寄送與交付方式先由店主與會員人工確認，之後再接正式訂單流程。
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ProductTabs
