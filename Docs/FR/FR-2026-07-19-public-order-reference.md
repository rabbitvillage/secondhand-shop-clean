# FR: 買家可見訂單編號與複製按鈕

## Summary

為訂單完成頁與會員訂單詳情提供固定格式的公開訂單編號、複製按鈕，並讓 Telegram 案件顯示同一編號。

## 1. What changed

- 以訂單建立日期與系統顯示序號產生 `SHOP-YYYYMMDD-XXXXXX` 格式。
- 訂單完成頁及會員訂單詳情新增醒目的編號區塊與「複製訂單編號」按鈕。
- 結帳案件連結正式訂單時保存公開訂單編號。
- Telegram 綁定與轉發訊息會在編號可用時顯示公開訂單編號。
- Telegram 的 `/quote 訂單編號` 為使用者唯讀自助查詢，不需金額或幣種。
- 店主設定配送費改用 `/setquote 訂單編號 金額 幣種`；其他店主指令仍接受公開訂單編號或內部案件編號。

## 2. Why it changed

買家原本不容易找到可用於後續付款、配送及客服核對的訂單編號，也沒有直接複製的入口。

## 3. Previous behavior

訂單頁僅以一行文字顯示系統數字序號，沒有複製按鈕；Telegram 只顯示內部結帳案件編號。初版修訂曾誤把 `/quote` 定義成店主寫入配送費的指令，導致使用者輸入訂單編號查詢時被要求額外提供金額與幣種。

## 4. New behavior

買家在訂單完成頁與會員訂單詳情都能看到並複製相同的公開訂單編號。Telegram 在正式訂單連結完成後會顯示同一編號；若使用者較早進入 Telegram，仍先以內部案件編號維持案件可追蹤性。使用者輸入 `/quote 訂單編號` 即可唯讀查詢交易狀態、商品金額、配送費與必要的付款或配送資訊。店主設定配送費使用 `/setquote`；`/paid`、`/ship`、`/cancel` 維持店主專用。

## 5. Files affected

- `apps/storefront/src/lib/util/order-reference.ts`
- `apps/storefront/src/modules/order/components/order-reference/index.tsx`
- `apps/storefront/src/modules/order/components/order-details/index.tsx`
- `apps/backend/src/checkout/order-reference.ts`
- `apps/backend/src/checkout/__tests__/order-reference.unit.spec.ts`
- `apps/backend/src/api/store/checkout-cases/link-order/route.ts`
- `apps/backend/src/api/hooks/telegram/route.ts`

## 6. Trading / order / risk / data impact

不改變價格、庫存、付款、配送或訂單成立條件。公開編號由既有訂單資料確定性產生，內部訂單識別碼與案件識別碼維持不變。`/quote` 僅讀取狀態且不寫入事件或案件；所有會改變配送、收款、出貨或取消狀態的指令仍限制為店主路徑。公開查詢摘要不包含姓名、地址、電子郵件或 Telegram 帳號資料。

## Verification

- 公開訂單編號單元測試通過。
- 後端正式建置通過。
- 前端 TypeScript 型別檢查通過。
- 前端正式建置通過。
- Telegram 通知採非阻斷式處理，通知服務暫時失敗不會使既有訂單成立或案件連結失敗。
- 正式站版本 `38f30ad` 的前端、後端與入口服務健康，首頁回應 HTTP 200。
- 正式前端容器已確認訂單完成頁與會員訂單詳情頁均包含「複製訂單編號」按鈕。
- 驗證用登入帳號目前沒有既有訂單，因此未建立假訂單進行按鈕點擊測試。
- 公開編號解析新增三個單元情境：格式產生、公開編號反查案件、內部案件編號相容，均已通過。
- 正式資料庫唯讀核對確認 `SHOP-20260718-000001` 對應的訂單存在，且已連結結帳案件。
- 修正版後端 `cdff92c` 已部署；後端、前端與入口服務健康，商店首頁回應 HTTP 200。
- 正式後端容器已確認包含「訂單編號或案件編號」的新指令說明與解析程式。
- `/quote` 唯讀摘要測試已通過；回覆只包含訂單編號、狀態、金額及必要的配送資料，不含個人資料。
- 後端正式建置已再次通過，並確認 `/setquote` 才會進入配送費寫入流程。
- 修正版後端 `561bd1c` 已部署；後端、既有前端與入口服務均為健康狀態，商店首頁回應 HTTP 200。
- 正式後端容器已確認包含 `/setquote` 指令，`/quote 訂單編號` 保持唯讀查詢。
- 為避免向真實 Telegram 對話主動注入測試訊息，正式環境未偽造 webhook；改以單元測試、正式建置、正式資料庫唯讀對照及容器程式標記完成驗證。
