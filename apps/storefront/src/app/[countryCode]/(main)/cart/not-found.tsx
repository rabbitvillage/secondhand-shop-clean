import { Metadata } from "next"

import InteractiveLink from "@modules/common/components/interactive-link"

export const metadata: Metadata = {
  title: "404",
  description: "找不到指定的保留清單",
}

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-64px)]">
      <h1 className="text-2xl-semi text-ui-fg-base">找不到保留清單</h1>
      <p className="text-small-regular text-ui-fg-base">
        您要查看的保留清單不存在，請清除瀏覽器 Cookie 後再試一次。
      </p>
      <InteractiveLink href="/">返回首頁</InteractiveLink>
    </div>
  )
}
