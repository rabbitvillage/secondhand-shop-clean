# 商店前端可見英文盤點

## 用途

找出商店前端可能直接呈現給使用者的英文文字，並檢查首頁後端資料是否仍帶有英文商品內容。

## 需要輸入的參數

- 專案根目錄：預設為目前資料夾。
- 商店網址：預設為 `http://localhost:8000`。
- 國家代碼：預設為 `dk`。

## 常用查詢指令

### 1. 掃描元件中的直接文字

```bash
rg -n --glob '*.tsx' --glob '*.ts' '>([^<{]*[A-Za-z][^<{]*)<' apps/storefront/src/app apps/storefront/src/modules
```

### 2. 掃描標籤、標題與輔助說明

```bash
rg -n --glob '*.tsx' --glob '*.ts' '(label|title|placeholder|description|aria-label|alt)=["`][^"`]*[A-Za-z][^"`]*["`]' apps/storefront/src/app apps/storefront/src/modules apps/storefront/src/lib
```

### 3. 檢查首頁精選商品

```bash
curl -fsS --max-time 15 http://localhost:8000/dk | rg -o 'data-testid="hero[^>]*>|<h1[^>]*>|<h2[^>]*>|<p[^>]*>[^<]+' | head -80
```

### 4. 檢查全部衣物頁的商品名稱

```bash
curl -fsS --max-time 15 http://localhost:8000/dk/store | rg -o 'data-testid="product-title">[^<]+' | sed 's/.*>//' | sort -u
```

## 查詢結果解讀

- 品牌、框架、付款服務、尺寸單位、幣別與程式內部識別字可以保留英文。
- 樣式名稱、測試識別字、網址路徑與程式狀態不會直接顯示，不應為了消除掃描結果而改名。
- 商品名稱、說明、分類與配送方式由後端資料提供，靜態原始碼掃描無法完整涵蓋，必須搭配實際頁面檢查。
- 掃描結果需要人工判讀，不能把「包含英文字母」直接視為錯誤。

## 使用限制

這些指令只用於介面語言盤點，不驗證價格、庫存、付款、訂單或風控資料，也不能依此結果進行下單或交易判斷。
