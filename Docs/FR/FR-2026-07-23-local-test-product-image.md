# FR-2026-07-23｜本機測試商品加入商品圖

## 這次改了什麼

在本機結帳測試商品腳本 [local-test-product.ts](../../apps/backend/src/scripts/local-test-product.ts) 中，為測試商品「【本機測試】靛藍工裝外套」（handle『代稱』：`local-dev-checkout-test-jacket`）加入商品圖（image URL『圖片網址』），並讓腳本在商品已存在時也會更新商品圖。

## 為什麼要改

測試商品原本沒有帶任何 `thumbnail`『縮圖』／`images`『圖片』，商店列表、商品頁與保留清單快顯都只顯示灰色佔位圖。需要一張實際商品圖，讓版面呈現與商品判斷（尤其保留清單快顯）更貼近真實情況。使用者提供了已上傳至 LSky Pro 圖床的圖片網址。

## 修改前行為

- 腳本建立商品時未帶 `thumbnail`／`images`，商品無圖、顯示佔位圖。
- 腳本遇到商品已存在時直接略過（不更新任何欄位），因此無法為既有的測試商品補圖。

## 修改後行為

- 新增常數 `TEST_PRODUCT_IMAGE_URL`，預設為 `https://img.example.com/i/test-product.png`，可用環境變數 `TEST_PRODUCT_IMAGE_URL` 覆寫。
- 建立商品時帶入 `thumbnail` 與 `images`（沿用專案 `product-upload/publish.ts` 的慣例：`thumbnail` 為字串網址、`images` 為 `[{ url }]`）。
- 商品已存在時改為以 `updateProductsWorkflow`『更新商品工作流』更新其 `thumbnail`／`images`（idempotent『可重複執行』），讓既有測試商品也套用最新圖片，而非直接略過。
- 已於本機實際執行腳本，將既有測試商品的商品圖更新為該網址。

## 影響檔案

- `apps/backend/src/scripts/local-test-product.ts`

## 交易、下單、風控與資料判斷影響

無。僅為本機開發測試商品補上顯示用的商品圖，不影響價格、庫存、下單、金流、風控或資料判斷。此腳本本就有 `CONFIRM_LOCAL_TEST_PRODUCT=yes` 關卡、且明訂只在本機兩區基線資料庫執行，正式環境不應執行。

## 驗證與部署

- 先以 `curl` 確認圖片網址可公開存取（HTTP 200、`content-type: image/png`）。
- 以 `CONFIRM_LOCAL_TEST_PRODUCT=yes medusa exec ./src/scripts/local-test-product.ts` 執行，腳本走「已存在」分支並成功更新商品圖（log 顯示更新網址）。
- storefront 商品頁 `/tw/products/local-dev-checkout-test-jacket` HTML 已含該圖片網址；瀏覽器實際載入，商品圖正常顯示（Next/Image 可從 `img.example.com` 載入），無破圖。
