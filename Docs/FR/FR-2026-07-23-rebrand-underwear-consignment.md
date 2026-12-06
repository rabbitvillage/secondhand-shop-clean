# FR-2026-07-23｜全站語意統一：二手衣物 → 示範寄售商店（原味內衣褲寄售）

## 這次改了什麼

把整個電商的語意由「二手衣物選品店」全面改版為「示範寄售商店」——原味內衣褲寄售平台。以既有的「商品上架工作台」欄位構成（材質／尺寸／連續穿著時間／清洗狀態／味道強度／味道描述／可見痕跡／瑕疵…）為語意本體，把前台、後台 Admin i18n、本機基線種子與資料庫分類拉齊。

## 為什麼要改

上架工作台（`apps/backend/src/product-upload/schema.ts`）其實早已是原味內衣褲市場的欄位設計，但前台仍呈現為「二手衣物選品店」（分類 配件／下身／外套／上身）。本次做語意統一，讓可見文案與後台管理都對齊工作台已確立的語意。

決策（經業主確認）：品牌＝**示範寄售商店**；分類＝**內褲／胸罩內衣／襪子／居家服／其他**；語氣＝**專業含蓄**（沿用工作台客觀口吻，不情色露骨）；商品性質主用語＝**貼身私物／貼身衣物**；`保留清單` 詞保留不動；範圍＝全面（前台＋後端＋DB）。

## 修改前行為

- 品牌與全站文案為「二手衣物選品店」；通用名詞「衣物」；分類「配件／下身／外套／上身」。
- 資料庫分類名稱與前台一致為服飾分類。

## 修改後行為

- **品牌**：全站「二手衣物選品店」→「示範寄售商店」。
- **前台文案**：`衣物`→`商品`；`選品系列`→`寄售系列`；商品性質 →「貼身私物」；`單件二手衣物` 徽章 →「單件寄售」；政策／客服頁改對齊工作台欄位（材質／尺寸／清洗狀態／味道／可見痕跡／瑕疵）；各頁 metadata 改為貼身私物寄售敘述。
- **後台 Admin i18n**（`admin/i18n/json/zhTW.json`）：`衣物`→`商品`、`選品店`→`寄售所`、`選品系列`→`寄售系列`、品牌。
- **本機基線種子**（`scripts/local-baseline-seed.ts`）：分類清單 →「內褲／胸罩內衣／襪子／居家服／其他」；店名與通路描述。
- **資料庫分類**：以一次性腳本 `scripts/rebrand-categories.ts`（`CONFIRM_REBRAND_CATEGORIES=yes` 關卡）把現行 4 分類改名（下身→內褲、上身→胸罩內衣、配件→襪子、外套→居家服）並補「其他」，name 與 handle 一併更新；本機測試商品（保留外套原樣，未改標題/圖）改綁到「其他」。
- **未改動（業主決定）**：三個已停用的服飾種子（`initial-data-seed`／`test-clothing-products-seed`／`storefront-copy-zh-hant`）中 20 件虛構服飾商品文案留作 legacy（這些腳本被明令不可執行、對線上零影響；僅品牌/店名已統一）。本機測試商品保留「靛藍工裝外套」與丹寧外套圖，僅改綁分類。

## 影響檔案

- 前台：約 24 個檔（品牌/nav/footer/side-menu/cart/product/account/policy/metadata/lib data 與 util）。
- 後端：`admin/i18n/json/zhTW.json`、`scripts/local-baseline-seed.ts`、`scripts/local-test-product.ts`、`migration-scripts/initial-data-seed.ts`（僅店名）、新檔 `scripts/rebrand-categories.ts`。

## 交易、下單、風控與資料判斷影響

無。全為顯示文案與分類名稱的語意改版，不改價格、庫存、下單、金流、風控或資料判斷邏輯。資料庫分類改名為 in-place update（可還原；基線先前已 pg_dump 備份）。

## 驗證與部署

- 前台實測：首頁 title「示範寄售商店」、`document.body` 已無「二手衣物選品店」殘留、無 console 錯誤。
- Admin i18n、storefront src 皆已 grep 確認無 `二手／衣物／選品` 殘留（保留清單除外）。
- 資料庫分類經 backend store API 確認為「內褲／胸罩內衣／襪子／居家服／其他」。
- **待處理**：前台頁尾/分類頁仍顯示舊分類名，因分類讀取使用 `force-cache`＋tag、無 revalidate 的持久 Data Cache『資料快取』（HANDOFF 既記之陷阱）；重啟 dev 亦不清（快取落地於 `.next/cache`）。需 `revalidateTag` 或清該 fetch-cache 後方會顯示新分類名。
- 註：改版期間曾重啟本機 dev stack；成人商品正式上線另需年齡驗證/18+ 進站閘門（本次未做，僅標記）。
