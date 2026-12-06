# VPS 商店部署檢查

## 查詢用途

在不輸出機密內容的前提下，檢查正式容器架構、服務健康、私有網路、資料數量與公開路由。這些指令只讀取狀態，不建立、不修改也不刪除商品或服務。

## 需要輸入的參數

- `RELEASE_DIR`：VPS 上目前版本的絕對路徑。
- `ENV_FILE`：VPS 上正式環境檔的絕對路徑。
- SSH 主機：`<SSH_USER>@<SERVER_HOST>`，連接埠 `<SSH_PORT>`。
- 正式網域：`shop.example.com`。

## 指令

### 1. 主機與映像架構

```bash
uname -m
docker image inspect \
  secondhand-shop-backend:${APP_VERSION} \
  secondhand-shop-storefront:${APP_VERSION} \
  secondhand-shop-uploader:${APP_VERSION} \
  --format '{{.RepoTags}} {{.Os}}/{{.Architecture}}'
```

預期主機為 `x86_64`，三個映像皆為 `linux/amd64`。

### 2. Compose 結構

```bash
docker compose \
  --env-file "${ENV_FILE}" \
  -f "${RELEASE_DIR}/deploy/docker-compose.production.yml" \
  config --quiet

docker compose \
  --env-file "${ENV_FILE}" \
  -f "${RELEASE_DIR}/deploy/docker-compose.production.yml" \
  ps
```

設定解析應無錯誤；除 Nginx Proxy Manager 原有的 80、81、443 外，商店服務不應新增公開主機連接埠。

### 3. 私有網路與健康狀態

```bash
docker inspect secondhand-shop-gateway \
  --format '{{json .NetworkSettings.Networks}}'

docker exec nginx-proxy-manager-app-1 \
  getent hosts secondhand-shop-gateway

docker inspect \
  secondhand-shop-backend \
  secondhand-shop-storefront \
  secondhand-shop-uploader \
  secondhand-shop-gateway \
  --format '{{.Name}} {{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}'
```

入口應同時加入 `secondhand-shop-private` 與 `nginx-proxy-manager_default`；其他應用只加入私有網路。

### 4. 資料數量

```bash
docker exec secondhand-shop-postgres \
  psql -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -X -A -F '|' -t \
  -c "select 'product', count(*) from product;
      select 'user', count(*) from \"user\";
      select 'api_key', count(*) from api_key;"
```

初次搬遷時應與本機搬遷前的數量一致。數量一致只證明資料筆數，仍需抽查商品內容與關聯。

### 5. 公開路由

```bash
curl -fsS -o /dev/null -w '%{http_code}\n' https://shop.example.com/health
curl -fsS -o /dev/null -w '%{http_code}\n' https://shop.example.com/dk
curl -fsS -o /dev/null -w '%{http_code}\n' https://shop.example.com/app
curl -fsS -o /dev/null -w '%{http_code}\n' https://shop.example.com/upload-tool/
curl -sS -o /dev/null -w '%{http_code}\n' https://shop.example.com/product-upload/schema
```

健康檢查、店面、管理介面與上架工具應可連線；公開的 `/product-upload/schema` 必須回傳 404。

## 查詢結果怎麼解讀

- 容器健康只代表程序和基本依賴可用，不代表商品、圖片、庫存或登入流程完整。
- 資料筆數相同仍需抽查既有商品、管理者登入、公開 API 金鑰與商品圖片。
- HTTPS 成功後才可把 Cloudflare 紀錄改為代理模式。

## 不能用於交易或資料決策的情況

- 不可只因健康檢查通過，就啟用付款、真實下單或對外宣告正式營運。
- 不可用商品總數判定庫存、售價、圖片與商品關聯全部正確。
- 不可將 HTTP 狀態碼當成圖床權杖或圖片實際上傳成功的證據。
