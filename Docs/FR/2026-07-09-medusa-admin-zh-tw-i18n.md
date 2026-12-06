# FR: Medusa Admin Traditional Chinese i18n

## 1. 這次改了什麼

- 啟用 Medusa Admin 的 `zhTW` 繁體中文翻譯資源匯出。
- 新增專案自訂的繁體中文翻譯覆蓋檔，將核心用語調整為二手衣物選品語境。
- 保留 `custom.secondhand` 翻譯命名空間，供後續 Admin extensions 使用。

## 2. 為什麼要改

專案後台需要先以繁體中文作為主要操作語言，降低維護商品、圖片、庫存、會員資料時的理解成本。

Medusa 2.17.2 已內建 `zhTW` 翻譯資源；本次改動是在專案層補上專屬用語，而不是修改第三方套件。

## 3. 修改前是什麼行為

- `apps/backend/src/admin/i18n/index.ts` 匯出空物件。
- Medusa Admin 可用內建語系，但本專案沒有自己的繁體中文翻譯覆蓋。
- 後台用語偏通用電商，例如「商品」、「商品系列」、「顧客」。

## 4. 修改後是什麼行為

- Admin i18n 匯出 `zhTW.translation`。
- 當後台語言切到繁體中文時，商品相關用語會更貼近本專案：
  - 商品 -> 衣物
  - 商品系列 -> 選品系列
  - 顧客 -> 會員
  - 中繼資料 -> 補充資料
- 可在後續自訂 Admin widgets/routes 中使用 `custom.secondhand.*` 翻譯 key。

## 5. 影響了哪些檔案

- `apps/backend/src/admin/i18n/index.ts`
- `apps/backend/src/admin/i18n/json/zhTW.json`
- `Docs/FR/2026-07-09-medusa-admin-zh-tw-i18n.md`

## 6. 有沒有影響交易、下單、風控或資料判斷

沒有。

本次只影響後台顯示文字與翻譯資源，不改資料庫 schema、商品資料結構、庫存計算、訂單流程、金流、會員驗證、風控或資料判斷邏輯。

## 7. 驗證方式

- 確認 Medusa dashboard 套件內建 `zhTW` 語言與翻譯資源。
- `node -e "JSON.parse(...)"` 驗證 `zhTW.json` 格式合法。
- `pnpm --filter @secondhand/backend build` 通過，Backend 與 Admin frontend build 均成功。
- 重啟 backend dev server 後，`/store/regions` API 回應 200，`/app` Admin 頁面回應 200。
- 建置輸出可找到本專案自訂繁中詞，例如「二手衣物選品店」、「補充資料」、「衣物圖片」。
- 使用者可在 Admin profile language 選擇「繁體中文(臺灣)」檢視後台文字。
