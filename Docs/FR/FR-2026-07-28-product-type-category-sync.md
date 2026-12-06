# FR：商品類型與衣物分類自動同步

## 1. 這次改了什麼

- 上架發布流程（`publish.ts`）新增分類自動同步：讀取上架表單的商品類型（自由文字），與分類樹比對後把商品掛進對應分類。
- 對照規則（`category-sync.ts`，純函式可測）：類型去除前後空白後與分類名稱**完全相同**（內褲／胸罩內衣／襪子／居家服／其他）→ 掛該分類；沒有命中 → 一律掛「其他」；連「其他」分類都不存在 → 不掛分類並記警告，不擋上架。
- 新增既有商品回填腳本 `sync:product-categories`（`src/scripts/`，`medusa exec` 明確呼叫）：只處理「目前沒有任何分類」的商品，已掛分類的一律不動；預設 dry run『模擬執行，不會真的寫入』，要寫入需 `CONFIRM_PRODUCT_CATEGORY_SYNC=yes`。
- 單元測試 `category-sync.unit.spec.ts`：命中、空白、自由文字落其他、部分相符不算命中、無其他分類回 none、metadata 取值防禦。

## 2. 為什麼要改

- 業主要求前後端同步：商品類型是商品文字屬性、衣物分類是 Medusa 分類樹，先前兩套完全分離，自由填寫類型不會出現在分類頁，是 HANDOFF 記載的既有營運阻塞之一。
- 規則刻意保守可預測：不做模糊比對，避免「內褲收納袋」被誤掛進「內褲」；分不進去的統一落「其他」，人工再調整。

## 3. 修改前的行為

- 上架的商品完全不掛分類；分類頁與頁尾入口永遠看不到新上架商品，需人工到後台補掛。

## 4. 修改後的行為

- 上架即自動掛分類（命中或其他）；上架後改類型不會回頭改分類，調整分類仍走後台商品頁。
- 既有未掛分類商品可用回填腳本一次補掛；本機 dry run 實測通過（唯一商品已掛分類，正確回報無需回填）。

## 5. 影響的檔案

- `apps/backend/src/product-upload/category-sync.ts`（新增）
- `apps/backend/src/product-upload/publish.ts`
- `apps/backend/src/scripts/sync-product-categories.ts`（新增）
- `apps/backend/src/product-upload/__tests__/category-sync.unit.spec.ts`（新增）
- `apps/backend/package.json`（新增 `sync:product-categories` 指令）
- `apps/launcher/public/guide.html`（03 章「目前分離」改為「已自動同步」與新對照說明）

## 6. 交易、下單、風控或資料判斷影響

- 不影響價格、庫存、結帳與付款；只影響商品的分類關聯（能見度）。
- 分類頁有持久快取，回填或上架後前台可能延遲呈現；不可因此重複上架商品。

## 驗證

- [x] `tsc --noEmit` 0 錯誤；後端單元測試 25 套件 120 項全過（含新增 6 項）。
- [x] 回填腳本本機 dry run 實跑通過。
- [ ] 下一批實際上架後，驗收「全部衣物」與分類頁實際呈現。
