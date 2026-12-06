# Secondhand Consignment Shop (Medusa + Next.js)

A small single-seller consignment / secondhand e-commerce stack built on
[Medusa v2](https://medusajs.com) (headless commerce backend) and a Next.js storefront, with a
separate single-operator product upload tool. The storefront copy is Traditional Chinese.

Checkout is order-centric: every order becomes a "checkout case" that ties together the member,
the Medusa order, payment, Telegram assistance and shipping. Two payment paths are supported:

- **Telegram assistance**: the buyer binds their Telegram account with a one-time start token; the
  shop owner answers and records quote / paid / shipped / cancelled through bot commands.
- **USDT on TRON (TRC20)**: an exact USDT quote is generated from configured rates, and the backend
  verifies confirmed TronGrid transfer events against the USDT contract, the configured receiving
  address, the exact amount and a unique transaction hash. Refunds are always manual.

No third-party card payment is enabled.

## Architecture

```text
apps/backend      Medusa v2 backend + admin (checkout-case module, trc20-payment provider,
                  Telegram webhook, product-upload API, LSKY Pro image host binding)
apps/storefront   Next.js storefront (products, member account, cart, checkout, order pages)
apps/uploader     Independent product upload web app (single operator, protobuf contract)
apps/launcher     Local service console on 127.0.0.1:7114 and owner workflow guide
proto/            Product upload protocol buffer contract
deploy/           Example Docker images, docker-compose and an internal gateway config
Docs/FR           Feature Refinement records (change history, Traditional Chinese)
Docs/custom-queries  Reusable read-only inspection queries
```

Medusa stores products, members, inventory, orders and image **URLs**. Product images live on an
external image host (LSKY Pro); only the backend holds the image host API token.

## Local setup

Prerequisites: Node.js 20+, PostgreSQL 15+, Redis, pnpm 10+.

```bash
pnpm install

cp apps/backend/.env.template apps/backend/.env            # set DATABASE_URL and secrets
cp apps/storefront/.env.template apps/storefront/.env.local
cp apps/uploader/.env.template apps/uploader/.env

cd apps/backend
pnpm medusa db:migrate
pnpm medusa user -e admin@example.com -p <choose-a-password>
cd ../..

pnpm backend:seed        # sample products (optional)
pnpm local:dev           # backend + storefront + uploader + launcher
```

Set `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` in `apps/storefront/.env.local` from Medusa Admin.

| Service | URL |
| --- | --- |
| Storefront | http://localhost:8000 |
| Medusa Admin | http://localhost:9000/app |
| Product uploader | http://localhost:8100 |
| Local service console | http://localhost:7114 |

## Environment variables

Templates (names only, no values): `.env.example` (same as `deploy/.env.production.template`),
`apps/backend/.env.template`, `apps/storefront/.env.template`, `apps/uploader/.env.template`.

| Variable | Used by | Description |
| --- | --- | --- |
| `DATABASE_URL`, `DATABASE_SSL` | backend | PostgreSQL connection |
| `REDIS_URL` / `REDIS_PASSWORD` | backend | Redis connection (production) |
| `JWT_SECRET`, `COOKIE_SECRET` | backend | Medusa auth secrets (long random values) |
| `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` | backend | Allowed origins |
| `SHOP_DOMAIN`, `SHOP_ORIGIN` | deploy, backend | Public shop domain / origin |
| `MEDUSA_PUBLISHABLE_KEY` / `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | storefront | Medusa publishable API key |
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL`, `NEXT_PUBLIC_BASE_URL`, `NEXT_PUBLIC_DEFAULT_REGION` | storefront | Backend URL, site URL, default region |
| `NEXT_PUBLIC_IMAGE_HOST_PROTOCOL` / `_HOSTNAME` / `_PATHNAME` | storefront | Allowed remote image host |
| `PRODUCT_UPLOADER_PASSWORD`, `PRODUCT_UPLOADER_SESSION_SECRET` | uploader | Operator login and cookie signing |
| `PRODUCT_UPLOAD_SHARED_SECRET` | backend, uploader | Service-to-service secret (same value in both) |
| `PRODUCT_UPLOAD_CURRENCIES`, `PRODUCT_UPLOAD_DEFAULT_CURRENCY` | backend, uploader | Price currencies offered by the uploader |
| `LSKY_BASE_URL`, `LSKY_API_TOKEN`, `LSKY_PUBLIC_HOSTNAME`, `LSKY_STRATEGY_ID` | backend | LSKY Pro image host |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` | backend | Telegram bot for checkout assistance |
| `TELEGRAM_OWNER_CHAT_ID`, `TELEGRAM_OWNER_USER_ID` | backend | Where owner notifications go / who may run owner commands |
| `TRC20_USDT_WALLET_ADDRESS` | backend | Your USDT (TRC20) receiving address |
| `TRC20_USDT_CONTRACT_ADDRESS` | backend | USDT contract (defaults to the public Tether TRC20 contract) |
| `TRONGRID_BASE_URL`, `TRONGRID_API_KEY` | backend | TronGrid API |
| `USDT_RATES_JSON`, `USDT_QUOTE_MINUTES` | backend | USDT per unit of each sales currency; quote validity |
| `CHECKOUT_SHIPPING_TWD`, `CHECKOUT_SHIPPING_CNY`, `CHECKOUT_SHIPPING_USD` | backend | Fixed shipping prices (`manual` allowed for USD) |

Checkout features stay disabled until their full set of variables is configured. Configuration
scripts (`configure:sales-currencies`, `configure:checkout-fulfillment`,
`configure:telegram-webhook`) each require an explicit `CONFIRM_...=yes` flag; back up the database first.

## Tests

```bash
pnpm --filter @secondhand/backend test:unit
pnpm --filter @secondhand/storefront test
pnpm --filter @secondhand/uploader test
pnpm --filter @secondhand/launcher test
```

## Deployment

`deploy/` contains a multi-stage Dockerfile, a production docker-compose file (PostgreSQL, Redis,
backend, storefront, uploader and an internal gateway that is the only container meant to sit
behind your reverse proxy) and `deploy/README.md` with the general procedure. Supply all values
through an env file that is never committed.

## License

MIT, see [LICENSE](LICENSE). Parts of the backend and storefront are derived from the Medusa
starter templates (Copyright (c) 2022 Medusa, MIT).

---

## 繁體中文說明

單一賣家的寄售／二手商品電商：後端使用 Medusa v2『梅杜莎，無頭電商後端』，前台使用 Next.js，另有獨立的
商品上架工作台與本機服務台。結帳以「結帳案件」串起會員、訂單、付款、Telegram 協助與配送；付款支援
Telegram 人工協助與 USDT-TRC20（後端以 TronGrid 已確認的鏈上轉帳核對合約、收款地址、精確金額與唯一交易雜湊），
退款一律人工處理，未啟用任何第三方刷卡金流。

安裝：`pnpm install` 後，依各 `.env.template` 建立環境檔、執行資料庫遷移與建立管理員，再用 `pnpm local:dev`
同時啟動。所有密鑰、收款地址、Telegram 編號與網域都只放在不進版控的環境檔中。
