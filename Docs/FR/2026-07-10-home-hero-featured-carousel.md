# FR: 首頁 Hero 精選商品輪播

## Summary

首頁 Hero 區改為 16:8 的商品精選輪播，暫時使用純色色塊作為視覺圖，並讓每張輪播都連到對應的 Medusa 商品頁。Medusa 後台商品詳情頁新增設定區，可控制該商品是否進入首頁輪播、排序與純色色碼。

## 1. What changed

- 前台首頁 Hero 區由靜態文案改為最多三張商品輪播。
- 首頁 Hero 橫幅比例由 16:8 微調為 13:6，並縮小上下留白，讓橫幅更寬、更扁。
- 首頁 Hero 橫幅新增左右箭頭按鈕，方便手動切換上一張或下一張精選商品。
- 左右箭頭移除圓形背景、邊框與陰影，改為低對比的純箭頭控制。
- 手機版為左右箭頭保留邊界並隱藏較長商品描述，避免箭頭遮住文字；商品名稱與查看商品按鈕仍保留。
- 輪播資料從商品 metadata 讀取：`featured_hero_enabled`、`featured_hero_slot`、`featured_hero_color`。
- 後台商品詳情頁新增首頁精選橫幅設定 widget。
- 後台新增自訂 admin API，用於更新商品的首頁精選 metadata。
- 種子資料將前三個範例商品預設為首頁精選輪播。

## 2. Why it changed

使用者希望 Hero 區呈現 16:8 的橫幅輪播，先用純色圖構築視覺比例，並要求每張輪播都能與 Medusa 商品對應、點擊後跳到商品頁，同時後台也能管理對應關係。

## 3. Previous behavior

首頁 Hero 區只顯示固定文字與瀏覽衣物按鈕，沒有商品輪播，也沒有後台設定精選商品的位置。

## 4. New behavior

首頁 Hero 區會讀取最多三個已設定為精選的商品，依 slot 排序後輪播顯示；每張輪播維持 13:6 比例，顯示純色色塊、商品標題、商品描述，點擊後進入商品詳情頁。使用者可透過低對比純箭頭或圓點快速切換精選商品。後台可在商品詳情頁設定是否啟用、順序與色碼。

## 5. Files affected

- `apps/storefront/src/lib/data/products.ts` - 新增首頁精選商品讀取與 metadata 正規化。
- `apps/storefront/src/modules/home/components/hero/index.tsx` - 將 Hero 改為讀取首頁精選商品。
- `apps/storefront/src/modules/home/components/hero/hero-carousel.tsx` - 新增輪播視覺、點擊導向、左右手動箭頭，並調整為 13:6 較寬扁比例。
- `apps/storefront/src/app/[countryCode]/(main)/page.tsx` - 傳入 countryCode 供 Hero 讀取商品。
- `apps/storefront/src/modules/layout/components/cart-dropdown/index.tsx` - 附帶修正既有計時器型別，讓 storefront TypeScript 檢查可通過。
- `apps/backend/src/api/admin/featured-hero/products/[id]/route.ts` - 新增後台更新首頁精選商品 metadata 的 API。
- `apps/backend/src/admin/widgets/product-featured-hero-widget.tsx` - 新增商品詳情頁後台設定元件。
- `apps/backend/src/migration-scripts/initial-data-seed.ts` - 將前三個範例商品預設為首頁精選輪播。

## 6. Trading / order / risk / data impact

不影響交易、下單、風控或資料判斷。這次只影響商品展示與商品 metadata 設定；金流仍維持暫緩。

## Verification

- 已執行 `node_modules/.bin/medusa build`（工作目錄：`apps/backend`），通過。
- 已執行 `node_modules/.bin/next build`（工作目錄：`apps/storefront`），通過；Next.js 顯示 browserslist 資料庫稍舊提示，非本次功能錯誤。
- 已執行 `node_modules/.bin/tsc -p src/admin/tsconfig.json --noEmit`（工作目錄：`apps/backend`），通過。
- 已執行 `node_modules/.bin/tsc --noEmit`（工作目錄：`apps/storefront`），通過。
- 已同步本機資料庫中三個範例商品的首頁精選 metadata，無需重跑 seed 即可看到輪播。
- 已確認 Store API 可讀到三個商品的首頁精選 metadata。
- 已確認 `POST /admin/featured-hero/products/:id` 未登入時回 401，代表路由已掛上且受後台權限保護。
- 已用 in-app browser 檢查首頁 Hero 點擊輪播會進入對應商品頁。
- 已用 in-app browser 檢查首頁 Hero 比例已調整為 2.167:1，對應 13:6。
- 已用 in-app browser『內建瀏覽器』檢查左右箭頭可手動切換商品：下一張可前進到下一個商品連結，上一張可回到前一個商品連結。
- 已用內建瀏覽器確認左右控制不含背景、圓形邊框或陰影，桌面畫面只顯示低對比箭頭。
- 已用 390 x 844 手機畫面量測箭頭與可見文字，重疊項目為 0，頁面水平溢位為 0。
