# 前端動態與互動細節修訂

## 1. 這次改了什麼

- 首頁精選商品輪播改為圖片與文字同步交疊切換。
- 輪播在滑鼠停留、鍵盤焦點停留或系統偏好減少動態時暫停自動播放。
- 手動切換後重新計算自動播放時間，避免剛點完就立即跳到下一張。
- 側邊選單、配送地區、語言選擇、保留清單與手機商品操作改用一致且較快的開關節奏。
- 可按壓元素加入輕微縮放回饋，滑過效果只在支援精準指標的裝置啟用。
- 商品卡保留低調陰影回饋，並讓商品縮圖使用實際商品名稱作為替代文字。
- 導覽列載入中的保留清單文字改為繁體中文。

## 2. 為什麼要改

原有功能可以操作，但部分內容會瞬間替換，部分關閉動畫採慢起步曲線，且觸控裝置與減少動態偏好沒有一致處理。這次依照 Emil Kowalski 的介面設計原則，讓回饋更直接、動態更克制，並維持商品圖片為主要視覺焦點。

## 3. 修改前行為

- 輪播直接替換目前商品，圖片與文字沒有過渡。
- 手動切換不會重設自動播放計時。
- 側邊選單與多個浮動選單在關閉時使用慢起步曲線。
- 部分轉場未限制動畫屬性。
- 按鈕與商品卡缺少一致的按壓回饋。
- 商品縮圖替代文字固定為英文通用名稱。

## 4. 修改後行為

- 輪播使用 240 毫秒透明度交疊，不移動商品本體。
- 抽屜使用快速回應的位移曲線，其他選單只轉場位移與透明度。
- 使用者操作後會獲得 140 至 160 毫秒的輕微按壓回饋。
- 系統偏好減少動態時，會停用自動輪播並移除非必要位移。
- 滑過效果只在滑鼠或其他精準指標裝置啟用。
- 商品卡讀屏文字會對應實際商品名稱。

## 5. 影響檔案

- `apps/storefront/src/styles/globals.css`
- `apps/storefront/tailwind.config.js`
- `apps/storefront/src/modules/home/components/hero/hero-carousel.tsx`
- `apps/storefront/src/modules/common/components/interactive-link/index.tsx`
- `apps/storefront/src/modules/layout/templates/nav/index.tsx`
- `apps/storefront/src/modules/layout/components/side-menu/index.tsx`
- `apps/storefront/src/modules/layout/components/country-select/index.tsx`
- `apps/storefront/src/modules/layout/components/language-select/index.tsx`
- `apps/storefront/src/modules/layout/components/cart-dropdown/index.tsx`
- `apps/storefront/src/modules/products/components/product-preview/index.tsx`
- `apps/storefront/src/modules/products/components/thumbnail/index.tsx`
- `apps/storefront/src/modules/products/components/product-actions/mobile-actions.tsx`

## 6. 交易、下單、風控或資料判斷影響

沒有。這次只修改前端顯示、互動回饋、無障礙文字與動態偏好處理，不改變商品資料、庫存、價格、會員、保留清單內容、交易、下單、風控或後端判斷。
