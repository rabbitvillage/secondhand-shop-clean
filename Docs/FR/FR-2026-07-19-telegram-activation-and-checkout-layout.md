# FR：Telegram 案件啟用可靠性與結帳協助區位置

## 1. 這次改了什麼

- 店主輸入缺少案件編號、案件不存在等可預期的 Telegram 指令錯誤時，Webhook 會回覆錯誤原因並正常確認更新，不再以 HTTP 400 讓 Telegram 重複重送同一則訊息。
- 買家手動輸入沒有案件碼的 `/start` 時，機器人會說明無法安全推測訂單，並指示回到商店使用附有案件憑證的連結及 Telegram 的「開始」按鈕。
- 新增 Telegram 深連結單元測試，確認一次性案件憑證會保留在合法的 `start` 參數中。
- 結帳的 Telegram 協助與停用的線上金流按鈕移到確認內容之後，成為主結帳流程最下方的輔助區塊。

## 2. 為什麼要改

正式環境出現無案件碼的 `/start` 與缺少案件編號的店主指令。後者回傳 HTTP 400，Telegram 因而保留待處理更新並重試，可能阻塞後續案件訊息。前者不能以「最近一筆訂單」猜測，否則不同買家的案件可能被錯誤綁定。原先協助區也位在配送與付款中間，干擾正常購入流程。

## 3. 修改前行為

- 店主對 `/quote`、`/paid`、`/ship` 或 `/cancel` 漏填案件編號時，Webhook 以 HTTP 400 回應。
- Telegram 會重送失敗更新，導致待處理佇列累積。
- 沒有案件碼的 `/start` 只得到簡短的未連結提示，未明確說明不能安全帶入訂單的原因。
- 協助與尚未啟用的線上金流按鈕位於配送與付款之間。

## 4. 修改後行為

- 可預期的店主輸入錯誤會回覆具體原因並以 HTTP 200 確認更新，後續 Telegram 訊息可繼續傳遞。
- 無案件碼的 `/start` 明確要求買家重新使用商店產生的深連結，並按 Telegram 顯示的「開始」按鈕；案件憑證仍不會公開到其他買家或以最近案件猜測。
- 正確深連結仍使用 Telegram 規定的 `https://t.me/<bot>?start=<token>` 格式，憑證僅限 64 個以內的 base64url 字元。
- 協助區改放在確認內容之後，主要的地址、配送、付款與確認流程保持連續。

## 5. 影響檔案

- `apps/backend/src/api/hooks/telegram/route.ts`
- `apps/backend/src/checkout/__tests__/telegram.unit.spec.ts`
- `apps/storefront/src/modules/checkout/templates/checkout-form/index.tsx`
- `apps/storefront/src/modules/checkout/components/checkout-assistance/index.tsx`

## 6. 交易、下單、風控與資料判斷影響

- **改善案件訊息可靠性**：可預期的指令格式錯誤不會阻塞 Telegram 更新佇列。
- **維持訂單隔離**：沒有一次性案件憑證時，系統拒絕以聊天帳號或最近案件推測訂單，避免跨買家資料洩漏或錯誤綁定。
- **不影響款項與訂單**：沒有改變 Medusa 訂單建立、USDT 核對、價格、配送費或既有付款狀態。
- **不啟用第三方金流**：線上金流按鈕仍維持停用，只改變顯示位置。

## 驗證紀錄

- Telegram 深連結單元測試通過。
- 後端 TypeScript 型別檢查通過。
- 店面 TypeScript 型別檢查與正式建置通過。
- 後端正式建置通過；本機環境仍輸出既有的 ts-node 設定警告，但建置結果為成功。
- VPS 已部署後端與店面版本 `9b4327c`；後端、店面與閘道健康檢查通過，公開店面路徑回應 200。
- Telegram Webhook 待處理更新已由 5 筆降為 0；最後一次 400 為部署前的歷史錯誤紀錄，部署後不再有待重送更新。
