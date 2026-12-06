import { Heading, Text } from "@modules/common/components/ui"
import TransferActions from "@modules/order/components/transfer-actions"
import TransferImage from "@modules/order/components/transfer-image"

export default async function TransferPage({
  params,
}: {
  params: { id: string; token: string }
}) {
  const { id, token } = params

  return (
    <div className="flex flex-col gap-y-4 items-start w-2/5 mx-auto mt-10 mb-20">
      <TransferImage />
      <div className="flex flex-col gap-y-6">
        <Heading level="h1" className="text-xl text-zinc-900">
          訂單 {id} 的轉移申請
        </Heading>
        <Text className="text-zinc-600">
          您收到一筆訂單（{id}
          ）的所有權轉移申請。若同意，請點選下方按鈕確認轉移。
        </Text>
        <div className="w-full h-px bg-zinc-200" />
        <Text className="text-zinc-600">
          接受後，新持有人將接手此訂單的相關權限與責任。
        </Text>
        <Text className="text-zinc-600">
          若您不認得這筆申請或希望保留訂單，無須進行任何操作。
        </Text>
        <div className="w-full h-px bg-zinc-200" />
        <TransferActions id={id} token={token} />
      </div>
    </div>
  )
}
