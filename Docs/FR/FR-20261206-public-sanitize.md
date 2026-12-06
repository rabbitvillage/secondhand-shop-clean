# FR-20261206 公開版去敏感化

## 1. 改了什麼
- 移除內部交接文件 `HANDOFF.md`、退役說明 `NOTE-RETIRED.md`、本機代理設定 `.claude/launch.json`。
- 移除 3 張未被程式引用的首頁大圖 `apps/storefront/public/images/hero/*.png`（每張 1.7–2.3 MB）。
- 移除第三方版權疑慮的頁尾小圖 `apps/storefront/public/images/brand/kraken-mark.png`，並從 `medusa-cta` 元件拿掉該圖。
- 內部網域（商店正式網域、圖床網域）一律改為 `shop.example.com`、`img.example.com`；包含程式預設值（`next.config.js`、`lib/data/products.ts`、`scripts/local-test-product.ts`）、Dockerfile 建置參數、docker-compose 預設值、所有 `.env` 範本、測試與文件。
- 商店品牌名稱改為通用的「示範寄售商店」；公開訂單編號前綴由業主品牌縮寫改為 `SHOP-`（後端與前台產生／解析一致，測試同步更新）。
- Telegram 機器人帳號名稱改為 `example_shop_bot`（測試）。
- 文件中的本機家目錄路徑、SSH 連接埠、正式資料庫紀錄 ID、備份檔指紋、會員與管理員信箱改為佔位字。
- 測試中的假 Telegram 編號與假密鑰改寫成掃描器不會誤判的寫法（值與語意不變）。
- `package.json` 的作者欄位由本機名稱改為 `rabbitvillage`。
- `.env.example`／`deploy/.env.production.template` 與 production compose 補上 `TELEGRAM_OWNER_USER_ID`（後端原本就支援，只是部署範本漏列）。
- 改寫 `README.md`（英文為主，附繁體中文）；`LICENSE` 保留 Medusa 原版權並加上 rabbitvillage；`.gitignore` 補上資料庫、備份、快取與建置產物。

## 2. 為什麼要改
準備以全新歷史公開成 `rabbitvillage/secondhand-shop-clean`，不可帶出內部網域、主機與維運細節、個人信箱、本機路徑、品牌識別與第三方版權圖片。

## 3. 修改前行為
- 未設定環境變數時，圖床網域與建置參數預設指向業主正式網域。
- 公開訂單編號格式為「業主品牌縮寫-YYYYMMDD-序號」。
- 頁尾「採用技術」區塊最後有一張第三方圖示。
- 首頁 hero 舊大圖檔仍在 repo 內但未被引用（hero 圖改由商品 metadata 的圖床網址提供）。

## 4. 修改後行為
- 未設定環境變數時，圖床與網站網址預設為 example.com 佔位字；正式使用必須自行設定。
- 公開訂單編號格式為 `SHOP-YYYYMMDD-序號`。後端只接受 `SHOP-` 前綴的訂單編號查詢案件。
- 頁尾只顯示 Medusa、Next.js、Codex 三個圖示。
- 其他功能（結帳案件、USDT-TRC20 核對、Telegram 協助、上架工具）邏輯完全不變。

## 5. 影響檔案
- 移除：`HANDOFF.md`、`NOTE-RETIRED.md`、`.claude/launch.json`、`apps/storefront/public/images/hero/01-vintage-sweatshirt.png`、`02-soft-linen-shirt.png`、`03-wide-cotton-trousers.png`、`apps/storefront/public/images/brand/kraken-mark.png`。
- 程式：`apps/backend/src/checkout/order-reference.ts`、`apps/storefront/src/lib/util/order-reference.ts`、`apps/storefront/src/modules/layout/components/medusa-cta/index.tsx`、`apps/storefront/next.config.js`、`apps/storefront/src/lib/data/products.ts`、`apps/backend/src/scripts/local-test-product.ts`、`apps/backend/src/scripts/local-baseline-seed.ts`、`apps/backend/src/scripts/rebrand-categories.ts`、`apps/backend/src/admin/i18n/json/zhTW.json`、店面多個頁面標題與版型檔（品牌字樣）、`apps/launcher/public/index.html`、`apps/launcher/public/guide.html`。
- 測試：`apps/backend/src/checkout/__tests__/{telegram,order-card,owner-notification,quote-summary,order-reference}.unit.spec.ts`、`apps/backend/src/product-upload/__tests__/image-host.unit.spec.ts`、`apps/uploader/tests/server.test.mjs`。
- 設定與部署：`.env.example`、`deploy/.env.production.template`、`deploy/Dockerfile`、`deploy/docker-compose.production.yml`、`deploy/README.md`、`apps/*/.env.template`、`apps/{backend,storefront}/package.json`、`.gitignore`、`LICENSE`、`README.md`。
- 文件：`Docs/FR/` 與 `Docs/custom-queries/` 中含網域、路徑、ID、信箱、品牌的檔案（只改字樣，不改內容結構）。

## 6. 是否影響交易、下單、風控或資料判斷
- 交易／下單：訂單編號前綴由品牌縮寫改為 `SHOP-`，屬顯示與查詢格式變更；若沿用舊資料庫，舊格式訂單編號將無法用公開編號查到案件（以案件 ID 仍可查）。公開版為全新部署用，無既有資料。
- 付款與風控：USDT 合約、收款地址（仍由環境變數提供）、金額核對、交易雜湊唯一性與人工退款流程都未改動。
- 資料判斷：無影響。後端 125 筆單元測試、店面／上架工具／服務台測試全部通過。
