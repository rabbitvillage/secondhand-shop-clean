import { Metadata } from "next"
import { Suspense } from "react"

import VerifyAccount from "@modules/account/components/verify-account"

export const metadata: Metadata = {
  title: "驗證電子信箱",
  description: "驗證電子信箱以完成會員註冊。",
}

export default function VerifyAccountPage() {
  return (
    <div className="w-full flex justify-center px-8 py-12">
      <Suspense
        fallback={
          <p className="text-base-regular text-ui-fg-base">
            正在驗證電子信箱...
          </p>
        }
      >
        <VerifyAccount />
      </Suspense>
    </div>
  )
}
