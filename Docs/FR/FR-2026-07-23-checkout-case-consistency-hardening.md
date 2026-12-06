# FR-2026-07-23｜結帳案件一致性與人工付款審查加固

- 狀態：blocked
- 最後更新：2026-07-23

## 這次改了什麼

在不碰前台品牌、商品分類、台灣地址組裝器、台灣／中國兩區幣別資料與正式環境的前提下，補上結帳案件的共用鎖、正式訂單唯一綁定、狀態轉換限制、管理端輸入驗證、正式訂單取消同步、完整出貨判斷、Telegram 權限界線，以及 USDT-TRC20 付款候選的人工審查邊界。

本次只修改主專案 `<PROJECT_ROOT>`。舊 `<OLD_PROJECT_ROOT>` 僅作為可讀工作檔參考，沒有整檔覆蓋主專案。

## 為什麼要改

原本多個入口可以同時更新同一個結帳案件，案件與正式訂單的關聯也只有一般索引；管理端、Telegram 與履約回寫各自直接改狀態，可能在重送或併發時產生改綁、倒退狀態、重複同步或部分履約誤標整單出貨。

原本 USDT-TRC20 流程會把客戶提交的交易雜湊直接寫入正式欄位並嘗試背景自動核對與付款授權。在尚未能安全證明交易所有權前，這會讓惡意或錯誤雜湊干擾真正付款案件。

## 修改前行為

- 案件更新沒有共用鎖；Telegram 一次性啟動碼與訂單綁定可能同時被重送。
- 同一正式訂單可在資料庫層連到多個有效案件。
- 管理端可直接提交未正規化的運費、幣別、承運商與追蹤碼。
- 狀態更新沒有統一的允許轉換表。
- 取消案件不一定同步取消正式 Medusa 訂單。
- 部分履約也可能把整個案件標成已出貨。
- 客戶提交的鏈上雜湊可能觸發背景自動核對、付款授權與訂單付款同步。
- Telegram 店主權限可能把群組聊天編號和實際使用者編號混為一談；唯讀報價查詢沒有強制案件綁定身分。
- 配送設定名稱不符時可能退回第一筆資料，造成錯選倉庫或配送設定檔。

## 修改後行為

- 所有重要案件寫入共用同一把案件鎖；訂單綁定另鎖保留清單與正式訂單，一次性 Telegram 啟動碼另鎖憑證雜湊。
- 正式訂單綁定同時核對會員、保留清單與訂單來源，拒絕改綁及不同案件重複綁定。
- 新增條件式唯一索引遷移；執行前先檢查有效案件的既有重複資料，發現問題即中止並提供診斷查詢。
- 統一限制案件狀態轉換；同狀態重送維持冪等，終態不得倒退。
- 管理端輸入會正規化並限制金額、三碼幣別、承運商與追蹤碼格式。
- 管理端或 Telegram 確認付款時，先同步正式訂單付款；取消時走 Medusa 正式取消工作流程。
- 只有所有未取消履約完整覆蓋訂單商品後，案件才會標記已出貨。
- 客戶提交的 USDT-TRC20 交易只記錄為 `candidate_tx_hash` 候選及人工審查事件，不占用正式 `tx_hash`，不授權付款、不同步正式訂單，也不由背景工作自動重試。
- 鏈上報價期限改用交易區塊時間判斷，不因稍後重查就錯誤拒絕期限內付款。
- Telegram 店主權限使用明確的使用者編號；群組聊天編號本身不授權。買家唯讀查詢只允許案件已綁定的使用者與聊天室。
- 配送設定只有在指定名稱吻合或資料唯一時才自動選取，否則中止。

## 影響檔案

- 環境範本：
  - `apps/backend/.env.template`
- 結帳與付款安全模組：
  - `apps/backend/src/checkout/admin-paid-transition.ts`
  - `apps/backend/src/checkout/admin-update-validation.ts`
  - `apps/backend/src/checkout/checkout-case-lock.ts`
  - `apps/backend/src/checkout/checkout-case-order-index.ts`
  - `apps/backend/src/checkout/medusa-fulfillment-sync.ts`
  - `apps/backend/src/checkout/medusa-order-cancel.ts`
  - `apps/backend/src/checkout/order-link.ts`
  - `apps/backend/src/checkout/payment-claim.ts`
  - `apps/backend/src/checkout/shipping-config.ts`
  - `apps/backend/src/checkout/status-transition.ts`
  - `apps/backend/src/checkout/telegram.ts`
  - `apps/backend/src/checkout/validation.ts`
- 路由與工作流程：
  - `apps/backend/src/api/admin/checkout-cases/[id]/route.ts`
  - `apps/backend/src/api/hooks/telegram/route.ts`
  - `apps/backend/src/api/store/checkout-cases/link-order/route.ts`
  - `apps/backend/src/api/store/checkout-cases/route.ts`
  - `apps/backend/src/jobs/recheck-trc20-payments.ts`
  - `apps/backend/src/workflows/checkout-case/claim-usdt-payment.ts`
- 配送與鏈上核對：
  - `apps/backend/src/migration-scripts/configure-checkout-fulfillment.ts`
  - `apps/backend/src/modules/trc20-payment/service.ts`
  - `apps/backend/src/modules/trc20-payment/tron.ts`
- 案件資料模型與遷移：
  - `apps/backend/src/modules/checkout-case/models/checkout-case.ts`
  - `apps/backend/src/modules/checkout-case/migrations/.snapshot-checkout-case.json`
  - `apps/backend/src/modules/checkout-case/migrations/Migration20260723000100.ts`
- 單元測試：
  - `apps/backend/src/checkout/__tests__/admin-paid-transition.unit.spec.ts`
  - `apps/backend/src/checkout/__tests__/admin-update-validation.unit.spec.ts`
  - `apps/backend/src/checkout/__tests__/checkout-case-lock.unit.spec.ts`
  - `apps/backend/src/checkout/__tests__/checkout-case-order-index.unit.spec.ts`
  - `apps/backend/src/checkout/__tests__/claim-usdt-payment.unit.spec.ts`
  - `apps/backend/src/checkout/__tests__/medusa-fulfillment-sync.unit.spec.ts`
  - `apps/backend/src/checkout/__tests__/medusa-order-cancel.unit.spec.ts`
  - `apps/backend/src/checkout/__tests__/order-link.unit.spec.ts`
  - `apps/backend/src/checkout/__tests__/payment-claim.unit.spec.ts`
  - `apps/backend/src/checkout/__tests__/shipping-config.unit.spec.ts`
  - `apps/backend/src/checkout/__tests__/status-transition.unit.spec.ts`
  - `apps/backend/src/checkout/__tests__/telegram.unit.spec.ts`
  - `apps/backend/src/jobs/__tests__/recheck-trc20-payments.unit.spec.ts`
  - `apps/backend/src/modules/trc20-payment/__tests__/tron.unit.spec.ts`

## 交易、下單、風控與資料判斷影響

- **交易／下單**：訂單建立本身不變；案件只能綁定同一會員、同一保留清單建立的正式訂單，且一張正式訂單只允許一個有效案件。
- **付款**：USDT-TRC20 客戶提交值降級為待人工審查候選，不再自動授權付款或標記正式訂單已付款。只有明確的管理端或店主確認流程可以同步正式付款。
- **履約**：只有整張訂單完整出貨才把案件標為已出貨；取消案件會同步正式訂單取消。
- **風控**：從先嘗試自動核對改為失敗關閉；錯誤、冒用或重複候選雜湊不能取得正式交易占用或付款狀態。
- **資料**：新增一個 `order_id` 條件式唯一索引遷移，但本次沒有執行遷移、沒有修改本機或正式資料庫，也沒有建立、付款、取消或出貨任何真實訂單。
- **品牌與分類**：沒有修改「示範寄售商店」品牌、貼身私物分類、前台文案、台灣地址組裝器或台灣／中國兩區基線。

## 驗證與剩餘驗收邊界

- `pnpm test:unit`：22 組測試、98 項測試全部通過。
- 本批程式定向 ESLint 檢查：0 錯誤；2 個測試檔因既有忽略規則產生警告。
- `git diff --check -- apps/backend`：通過。
- 品牌隔離掃描：本批後端安全路徑沒有「二手衣物選品店」、私香分類或前台品牌字串。
- `pnpm build` 已完成型別產生與前端管理介面編譯；後端完整建置被目前工作樹既有的 `apps/backend/src/scripts/local-baseline-seed.ts` 8 個型別錯誤擋住。本批新增或修改檔案沒有出現在建置錯誤清單。
- 尚未執行 `Migration20260723000100`，因此資料庫唯一索引尚未生效。
- 本機尚未註冊 USDT 付款提供者，無法進行真實付款端到端驗收。
- 未觸碰正式環境；正式部署前仍須備份資料庫、唯讀執行重複訂單關聯診斷、修復完整建置阻塞並完成整合驗收。
