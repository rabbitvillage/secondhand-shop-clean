# FR: 付款確認回寫 Medusa 訂單

## Summary

將 Telegram 人工收款確認與 USDT-TRC20 鏈上核對結果回寫 Medusa 正式付款集合，避免結帳案件顯示已付款但訂單仍停留在僅授權、未入帳狀態。

## 1. What changed

- 新增共用的 Medusa 訂單付款同步器。
- Telegram 店主 `/paid` 會先完成 Medusa 付款入帳，成功後才更新結帳案件為已付款。
- USDT 鏈上付款確認後，若案件已連結訂單會立即同步；若付款確認早於訂單建立，連結訂單時補做同步。
- 後台將案件設為已付款時也會走相同同步器。
- 同步器會辨識已完成付款，重複執行不會再次入帳。

## 2. Why it changed

原有 `/paid` 與 USDT 核對只更新自訂結帳案件。Medusa 訂單付款集合仍可能維持已授權但未入帳，造成後台付款狀態與案件狀態不一致。

## 3. Previous behavior

案件可以顯示已付款，但 Medusa 訂單付款集合沒有擷取付款；Telegram、USDT 與後台案件更新各自處理狀態，沒有統一的正式訂單回寫邊界。

## 4. New behavior

所有已付款入口先核對正式訂單及付款集合。已有已授權付款時執行擷取；尚未建立付款但集合允許人工入帳時使用系統付款提供者建立並擷取；已完成時直接視為同步成功。付款集合不一致時拒絕猜測成功，也不會先把案件標示已付款。

付款成功只代表進入待出貨階段，不會自動把訂單標記為配送完成。出貨與訂單完成仍是後續獨立流程。

## 5. Files affected

- `apps/backend/src/checkout/medusa-payment-sync.ts`
- `apps/backend/src/checkout/__tests__/medusa-payment-sync.unit.spec.ts`
- `apps/backend/src/api/hooks/telegram/route.ts`
- `apps/backend/src/api/store/checkout-cases/link-order/route.ts`
- `apps/backend/src/workflows/checkout-case/claim-usdt-payment.ts`
- `apps/backend/src/api/admin/checkout-cases/[id]/route.ts`

## 6. Trading / order / risk / data impact

會改變真實訂單付款狀態：只有店主確認或鏈上核對成功後才會擷取 Medusa 付款。同步採重複執行安全判斷，避免 Telegram 重送、背景重查或訂單連結重試造成重複入帳。付款集合資料不一致時停止並保留原狀，不猜測付款成功。不會自動退款、出貨或完成訂單。

## Verification

- 後端單元測試 12 組、共 41 項通過；付款同步涵蓋已完成略過、既有付款擷取、人工付款建立、矛盾狀態拒絕及取消付款拒絕。
- 後端正式建置通過。
- 部署前建立 PostgreSQL 邏輯備份：`/opt/secondhand-shop/backups/20260719-28ef97b-predeploy/postgres.dump`。
- 正式後端 `28ef97b` 已部署；後端、既有前端、上架工具與入口服務均健康，健康端點、商店與管理介面皆回應 HTTP 200。
- 正式容器已確認載入 `syncMedusaOrderPayment` 與 Medusa `capturePaymentWorkflow`。
- 正式既有訂單只做唯讀驗證，付款集合仍為 `authorized` 且沒有擷取時間；沒有以測試名義偽造收款或改動訂單。
