# VPS 正式環境部署

## 架構邊界

- 正式映像只在目標 VPS 的 `linux/amd64` 平台建置。
- 本機只傳送 Git 追蹤的原始碼，不傳送 `node_modules`、`.next`、`.medusa` 或 `dist`。
- PostgreSQL、Redis、後端、店面前端與上架工具都只在私有容器網路中運作。
- 只有 `secondhand-shop-gateway:8080` 加入既有 `nginx-proxy-manager_default` 網路，不發布任何主機連接埠。
- `shop.example.com` 的 `/store`、`/auth`、`/admin`、`/app`、`/hooks` 與 `/health` 轉往後端；`/upload-tool/` 轉往上架工具；其他路徑轉往店面前端。
- `/product-upload/` 只允許上架工具經私有容器網路呼叫，不對公開網域開放。

## VPS 目錄

```text
/opt/secondhand-shop/
  backups/
  releases/<Git commit>/
  shared/.env.production
```

每一版使用新的 release 目錄，避免以覆寫或刪除方式更新既有版本。

## 初次部署順序

1. 將 `git archive` 產生的版本內容傳到新的 release 目錄。
2. 以 `deploy/.env.production.template` 為欄位清單，在 `shared/.env.production` 建立權限 0600 的正式機密設定。
3. 先啟動 PostgreSQL 與 Redis。
4. 使用 `pg_dump` 與 `pg_restore` 將本機資料庫邏輯搬遷到 VPS；不可複製 PostgreSQL 資料目錄。
5. 在 VPS 原生建置三個 `linux/amd64` 映像。
6. 啟動完整 Compose，讓一次性 migration 成功完成後再啟動後端；正式自動流程會略過可能刪表的連結同步，以及不應在既有資料庫重跑的種子腳本。
7. 從 Nginx Proxy Manager 建立 `shop.example.com`，目標為 `secondhand-shop-gateway:8080`。
8. 申請憑證並開啟強制 HTTPS，先不開 HSTS。
9. 逐項驗證健康檢查、商品頁、管理介面、上架工具登入與圖床上傳。
10. 在備份後，以明確的台灣、中國運費及國際運費設定執行 `configure:checkout-fulfillment`；國際運費可明確設定為 `manual`，代表只能透過 Telegram 人工報價，不可當成免運。
11. 啟用 USDT 前，設定收款地址與三個銷售幣別的靜態換算率，再執行 `configure:sales-currencies` 將已註冊的付款提供者綁到三個地區。
12. Telegram 機器人權杖若曾出現在對話或紀錄中，預設必須先向 BotFather 輪替；只有店主針對該權杖明確接受風險且 FR 留下紀錄時才可例外沿用。設定權杖、店主編號、機器人名稱與 webhook 密鑰後，再執行 `configure:telegram-webhook`。

## 安全限制

- 不把 `.env.production` 加入 Git。
- 不把 LSKY 權杖放入前端或上架工具。
- 不公開 PostgreSQL、Redis、後端、店面前端或上架工具的主機連接埠。
- 不直接修改 Nginx Proxy Manager 的 SQLite 資料庫或手寫其 proxy host 設定。
- 不在自動資料庫升級中執行連結刪表；需要變更連結表時，必須先獨立檢查資料與取得明確同意。
- 不在自動資料庫升級中重跑種子腳本；正式資料沿用經驗證的邏輯備份，種子資料只能由獨立、明確的維護流程處理。
- USDT 只核對已確認的 TRC20 Transfer 事件、指定 USDT 合約、指定收款地址與精確金額；同一交易雜湊不可綁到兩個案件。
- 不接受買家的私鑰、助記詞或交易所密碼。退款不會自動執行，必須由管理者人工處理並留下新的鏈上交易紀錄。
- 線上金流按鈕只做佔位且不可按；啟用任何第三方金流前必須另做提供者與退款流程驗證。

## 結帳啟用條件

以下三組資料缺一時，對應功能應維持未啟用：

1. 配送：`CHECKOUT_SHIPPING_TWD`、`CHECKOUT_SHIPPING_CNY`、`CHECKOUT_SHIPPING_USD`；前兩者必須是固定金額，國際 USD 可使用 `manual`。
2. USDT：`TRC20_USDT_WALLET_ADDRESS`、`USDT_RATES_JSON`，以及可選的 TronGrid API 金鑰。
3. Telegram：輪替後的機器人權杖、機器人名稱、店主聊天編號與 webhook 密鑰。

所有設定指令都需要各自的 `CONFIRM_...=yes` 確認旗標；執行前先建立 PostgreSQL 邏輯備份。
