# 商店前端繁體中文可見文案修訂

## 1. 這次改了什麼

- 將商店前端的一般可見文案改為繁體中文，範圍包含頁面標題、會員、地址、保留清單、結帳、訂單、商品篩選、錯誤頁、免運提示與頁尾。
- 保留品牌、框架、付款服務等專有名詞，以及尺寸、幣別與數量單位。
- 新增前端錯誤訊息轉換，避免後端或付款元件的英文錯誤直接顯示給使用者。
- 將四件首頁精選商品、商品分類與配送方式的預設資料改為繁體中文。
- 新增可重複執行的既有測試資料修正腳本，保留商品網址、庫存編號與資料關聯。
- 將訂單日期固定使用台灣格式，並把訂單與付款狀態轉成中文。

## 2. 為什麼要改

商店主要使用者以繁體中文閱讀。原始起始範本仍在會員、結帳、訂單及錯誤流程中保留大量英文，首頁精選商品與分類資料也會從後端直接帶出英文，造成介面語言不一致。

## 3. 修改前行為

- 首頁精選橫幅顯示英文商品名稱與英文說明。
- 會員、地址、結帳、訂單與查無頁面混用中英文。
- 訂單狀態與日期可能以英文顯示。
- 後端或付款元件的英文錯誤可能直接呈現在畫面上。
- 商品分類與配送方式會顯示英文種子資料。

## 4. 修改後行為

- 一般介面文案以繁體中文呈現。
- Medusa、Next.js、OpenAI Codex、GitHub、PayPal、Stripe 等專有名詞保留原文。
- 尺寸、幣別、百分比與件數等量詞及符號維持原有格式。
- 常見錯誤會顯示明確中文，其餘未知錯誤改用中文通用提示，原始錯誤仍保留在開發記錄。
- 首頁精選商品、分類與配送方式在新建環境及目前本機測試資料中皆可更新為繁體中文。

## 5. 影響檔案

- `apps/storefront/src/app/`：頁面中繼資料、查無頁面、會員、保留清單、訂單與商店頁。
- `apps/storefront/src/modules/account/`：登入、註冊、驗證、個人資料、地址與訂單總覽。
- `apps/storefront/src/modules/cart/`：保留清單品項錯誤提示。
- `apps/storefront/src/modules/checkout/`：地址、配送、優惠、付款與確認內容。
- `apps/storefront/src/modules/common/`：金額摘要、原價、載入文字、品項與付款圖示說明。
- `apps/storefront/src/modules/home/`、`layout/`、`order/`、`products/`、`shipping/`、`store/`：首頁、頁尾、訂單、商品、免運與篩選文案。
- `apps/storefront/src/lib/util/storefront-error-message.ts`：前端錯誤訊息轉換。
- `apps/storefront/src/lib/util/product-option-display.ts`：既有英文商品選項的顯示轉換。
- `apps/backend/src/migration-scripts/initial-data-seed.ts`：新環境的繁體中文種子資料。
- `apps/backend/src/migration-scripts/test-clothing-products-seed.ts`：相容中文與舊英文分類名稱。
- `apps/backend/src/migration-scripts/storefront-copy-zh-hant.ts`：既有測試資料的繁體中文修正。
- `apps/backend/package.json`：新增資料修正指令。
- `Docs/custom-queries/storefront-visible-language-audit.md`：可見英文盤點方式。

## 6. 交易、下單、風控與資料判斷影響

- 交易：沒有改動交易邏輯。
- 下單：沒有啟用或改動金流、付款、訂單成立條件與庫存扣減；只修改可見文字與錯誤顯示。
- 風控：沒有影響。
- 資料判斷：沒有改動價格、庫存、分類篩選或商品判斷規則。資料修正腳本只更新測試商品、分類、配送方式及款式的顯示文字，不改商品網址、價格、庫存或關聯。
