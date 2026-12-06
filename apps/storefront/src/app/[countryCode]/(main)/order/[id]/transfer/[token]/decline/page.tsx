import { declineTransferRequest } from "@lib/data/orders"
import { Heading, Text } from "@modules/common/components/ui"
import TransferImage from "@modules/order/components/transfer-image"

export default async function TransferPage({
  params,
}: {
  params: { id: string; token: string }
}) {
  const { id, token } = params

  const { success, error } = await declineTransferRequest(id, token)

  return (
    <div className="flex flex-col gap-y-4 items-start w-2/5 mx-auto mt-10 mb-20">
      <TransferImage />
      <div className="flex flex-col gap-y-6">
        {success && (
          <>
            <Heading level="h1" className="text-xl text-zinc-900">
              已拒絕訂單轉移
            </Heading>
            <Text className="text-zinc-600">
              已成功拒絕訂單 {id} 的轉移申請。
            </Text>
          </>
        )}
        {!success && (
          <>
            <Text className="text-zinc-600">
              拒絕轉移時發生錯誤，請稍後再試。
            </Text>
            {error && <Text className="text-red-500">錯誤訊息：{error}</Text>}
          </>
        )}
      </div>
    </div>
  )
}
