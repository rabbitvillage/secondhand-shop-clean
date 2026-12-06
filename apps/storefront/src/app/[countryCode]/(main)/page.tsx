import { Metadata } from "next"

import Hero from "@modules/home/components/hero"
import LatestProducts from "@modules/home/components/latest-products"
import { getRegion } from "@lib/data/regions"

export const metadata: Metadata = {
  title: "示範寄售商店",
  description:
    "貼身私物寄售平台，每件皆為單件商品，逐件確認材質、尺寸與狀態；支援會員、商品細節與保留清單。",
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params

  const { countryCode } = params

  const region = await getRegion(countryCode)

  if (!region) {
    return null
  }

  return (
    <>
      <Hero countryCode={countryCode} />
      <LatestProducts countryCode={countryCode} region={region} />
    </>
  )
}
