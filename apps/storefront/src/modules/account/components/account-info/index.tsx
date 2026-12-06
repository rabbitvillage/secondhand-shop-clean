import { Disclosure } from "@headlessui/react"
import { Badge, Button, clx } from "@modules/common/components/ui"
import { useEffect, useRef } from "react"

import useToggleState from "@lib/hooks/use-toggle-state"
import { useFormStatus } from "react-dom"

// 成功訊息在顯示多久（毫秒）後自動消失。
// success message auto-dismiss timeout『成功訊息自動消失的逾時時間』
// 讓每個區塊的「已成功更新」訊息不會永久殘留在畫面上；否則舊訊息會一直掛著，
// 之後點其他區塊的「編輯」時，看起來就像那一區塊被誤觸發了成功狀態。
const SUCCESS_MESSAGE_TIMEOUT_MS = 4000

type AccountInfoProps = {
  label: string
  currentInfo: string | React.ReactNode
  isSuccess?: boolean
  isError?: boolean
  errorMessage?: string
  clearState: () => void
  children?: React.ReactNode
  "data-testid"?: string
}

const AccountInfo = ({
  label,
  currentInfo,
  isSuccess,
  isError,
  clearState,
  errorMessage = "發生錯誤，請稍後再試",
  children,
  "data-testid": dataTestid,
}: AccountInfoProps) => {
  const { state, close, toggle } = useToggleState()

  const { pending } = useFormStatus()

  // 用 ref 保存最新的 close / clearState。
  // useToggleState 與父層每次 render 都會產生新的函式參考，若直接放進 effect 依賴，
  // 會讓自動關閉與自動消失的計時器在每次 render 重設。改用 ref 後，effect 只依賴
  // isSuccess『是否成功』，計時器只在「成功」發生的那一刻建立一次。
  const closeRef = useRef(close)
  closeRef.current = close
  const clearStateRef = useRef(clearState)
  clearStateRef.current = clearState

  const handleToggle = () => {
    clearState()
    setTimeout(() => toggle(), 100)
  }

  useEffect(() => {
    if (!isSuccess) {
      return
    }

    // 更新成功：先收合編輯區，再於逾時後自動清掉成功訊息，避免訊息殘留。
    closeRef.current()
    const timer = setTimeout(() => {
      clearStateRef.current()
    }, SUCCESS_MESSAGE_TIMEOUT_MS)

    return () => clearTimeout(timer)
  }, [isSuccess])

  return (
    <div className="text-small-regular" data-testid={dataTestid}>
      <div className="flex items-end justify-between">
        <div className="flex flex-col">
          <span className="uppercase text-ui-fg-base">{label}</span>
          <div className="flex items-center flex-1 basis-0 justify-end gap-x-4">
            {typeof currentInfo === "string" ? (
              <span className="font-semibold" data-testid="current-info">
                {currentInfo}
              </span>
            ) : (
              currentInfo
            )}
          </div>
        </div>
        <div>
          <Button
            variant="secondary"
            className="w-[100px] min-h-[25px] py-1"
            onClick={handleToggle}
            type={state ? "reset" : "button"}
            data-testid="edit-button"
            data-active={state}
          >
            {state ? "取消" : "編輯"}
          </Button>
        </div>
      </div>

      {/* Success state */}
      <Disclosure>
        <Disclosure.Panel
          static
          className={clx(
            "transition-[max-height,opacity] duration-300 ease-in-out overflow-hidden",
            {
              "max-h-[1000px] opacity-100": isSuccess,
              "max-h-0 opacity-0": !isSuccess,
            },
          )}
          data-testid="success-message"
        >
          <Badge className="p-2 my-4" color="green">
            <span>{label}已成功更新</span>
          </Badge>
        </Disclosure.Panel>
      </Disclosure>

      {/* Error state  */}
      <Disclosure>
        <Disclosure.Panel
          static
          className={clx(
            "transition-[max-height,opacity] duration-300 ease-in-out overflow-hidden",
            {
              "max-h-[1000px] opacity-100": isError,
              "max-h-0 opacity-0": !isError,
            },
          )}
          data-testid="error-message"
        >
          <Badge className="p-2 my-4" color="red">
            <span>{errorMessage}</span>
          </Badge>
        </Disclosure.Panel>
      </Disclosure>

      <Disclosure>
        <Disclosure.Panel
          static
          className={clx(
            "transition-[max-height,opacity] duration-300 ease-in-out",
            {
              // 展開時 overflow-visible：避免國家下拉選單、focus 外框被裁切。
              "max-h-[1000px] opacity-100 overflow-visible": state,
              // 收合時必須 overflow-hidden + pointer-events-none『不接收滑鼠事件』。
              // 否則 max-h-0 搭配 overflow-visible，表單內容（含「儲存變更」submit 按鈕）
              // 會溢出、隱形覆蓋到下一個區塊的「編輯」按鈕上；opacity-0 不會擋滑鼠，
              // 導致實體點擊被下方隱形按鈕攔截 —— 表現為「點某區塊的編輯，卻送出上一個
              // 區塊的表單」（例如點帳單地址編輯卻觸發電話更新、且帳單地址編輯打不開）。
              "max-h-0 opacity-0 overflow-hidden pointer-events-none": !state,
            },
          )}
        >
          <div className="flex flex-col gap-y-2 py-4">
            <div>{children}</div>
            <div className="flex items-center justify-end mt-2">
              <Button
                isLoading={pending}
                className="w-full small:max-w-[140px]"
                type="submit"
                data-testid="save-button"
              >
                儲存變更
              </Button>
            </div>
          </div>
        </Disclosure.Panel>
      </Disclosure>
    </div>
  )
}

export default AccountInfo
