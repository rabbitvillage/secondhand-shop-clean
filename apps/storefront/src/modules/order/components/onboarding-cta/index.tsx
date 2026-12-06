"use client"

import { resetOnboardingState } from "@lib/data/onboarding"
import { Button, Container, Text } from "@modules/common/components/ui"

const OnboardingCta = ({ orderId }: { orderId: string }) => {
  return (
    <Container className="max-w-4xl h-full bg-ui-bg-subtle w-full">
      <div className="flex flex-col gap-y-4 center p-4 md:items-center">
        <Text className="text-ui-fg-base text-xl">測試訂單已成功建立！</Text>
        <Text className="text-ui-fg-subtle text-small-regular">
          現在可以前往管理後台完成商店設定。
        </Text>
        <Button
          className="w-fit"
          size="large"
          onClick={() => resetOnboardingState(orderId)}
        >
          前往管理後台完成設定
        </Button>
      </div>
    </Container>
  )
}

export default OnboardingCta
