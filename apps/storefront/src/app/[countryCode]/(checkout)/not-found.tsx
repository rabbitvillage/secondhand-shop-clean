import InteractiveLink from "@modules/common/components/interactive-link"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "404",
  description: "找不到指定頁面",
}

export default async function NotFound() {
  return (
    <div className="flex flex-col gap-4 items-center justify-center min-h-[calc(100vh-64px)]">
      <h1 className="text-2xl-semi text-ui-fg-base">找不到頁面</h1>
      <p className="text-small-regular text-ui-fg-base">
        您要前往的頁面不存在。
      </p>
      <InteractiveLink href="/">返回首頁</InteractiveLink>
    </div>
  )
}
