# FR-2026-07-19｜已售罄商品霧化與標記

## 這次改了什麼

依商品變體的庫存狀態，在商品列表卡片與商品詳情圖片牆加入靜態霧化遮罩，並顯示「已售罄」標記。

## 為什麼要改

單件商品售出後，買家需要在進入商品與加入保留清單前就清楚辨識其不可保留狀態，避免誤點與不必要的交易溝通。

## 修改前行為

商品詳情的保留按鈕會依庫存停用，但商品圖片與列表卡片仍與可販售商品呈現相同，且庫存判斷邏輯只存在於互動元件內。

## 修改後行為

當全部變體均不可保留時，商品卡片縮圖及商品詳情圖片皆會套用霧化效果與「已售罄」標記。可售變體、允許缺貨下單變體與不管理庫存變體均維持正常呈現。詳情按鈕與視覺標記共用同一套可保留判斷。

## 影響檔案

- `apps/storefront/src/lib/util/product-availability.ts`
- `apps/storefront/src/lib/data/products.ts`
- `apps/storefront/src/modules/products/components/sold-out-overlay/index.tsx`
- `apps/storefront/src/modules/products/components/thumbnail/index.tsx`
- `apps/storefront/src/modules/products/components/product-preview/index.tsx`
- `apps/storefront/src/modules/products/components/image-gallery/index.tsx`
- `apps/storefront/src/modules/products/templates/index.tsx`
- `apps/storefront/src/modules/products/components/product-actions/index.tsx`

## 交易、下單、風控與資料判斷影響

不新增或扣減庫存，不改變訂單、付款、配送或風控資料。僅統一既有的商品可保留判斷，讓視覺狀態與既有按鈕停用邏輯一致。

## 驗證與部署

- 前端正式建置與 TypeScript 型別檢查均已通過。
- 正式站的前端、後端與入口服務健康，商店首頁回應 HTTP 200。
- 已實際確認已售罄商品的列表卡片與商品詳情皆顯示「已售罄」；詳情圖片為霧化狀態，保留按鈕維持停用。
