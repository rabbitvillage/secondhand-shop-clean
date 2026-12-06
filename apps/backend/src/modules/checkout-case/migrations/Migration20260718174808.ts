import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260718174808 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "checkout_case" drop constraint if exists "checkout_case_telegram_start_token_hash_unique";`);
    this.addSql(`alter table if exists "checkout_case" drop constraint if exists "checkout_case_tx_hash_unique";`);
    this.addSql(`alter table if exists "checkout_case" drop constraint if exists "checkout_case_payment_session_id_unique";`);
    this.addSql(`alter table if exists "checkout_case" drop constraint if exists "checkout_case_cart_id_unique";`);
    this.addSql(`create table if not exists "checkout_case" ("id" text not null, "cart_id" text not null, "customer_id" text not null, "order_id" text null, "payment_session_id" text null, "mode" text check ("mode" in ('telegram_assisted', 'usdt_trc20')) not null default 'telegram_assisted', "status" text check ("status" in ('draft', 'awaiting_telegram', 'negotiating', 'awaiting_shipping_quote', 'awaiting_payment', 'payment_review', 'paid', 'ready_to_ship', 'shipped', 'completed', 'canceled', 'expired')) not null default 'draft', "currency_code" text not null, "cart_total" numeric not null, "shipping_amount" numeric null, "shipping_currency" text null, "usdt_amount" text null, "quote_rate" text null, "quote_expires_at" timestamptz null, "tx_hash" text null, "payer_type" text check ("payer_type" in ('self', 'third_party', 'exchange')) null, "payer_name" text null, "sender_address" text null, "telegram_start_token_hash" text null, "telegram_user_id" text null, "telegram_chat_id" text null, "telegram_username" text null, "owner_message_id" text null, "carrier" text null, "tracking_number" text null, "metadata" jsonb null, "raw_cart_total" jsonb not null, "raw_shipping_amount" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "checkout_case_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_checkout_case_cart_id_unique" ON "checkout_case" ("cart_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_checkout_case_customer_id" ON "checkout_case" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_checkout_case_deleted_at" ON "checkout_case" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_checkout_case_status_updated_at" ON "checkout_case" ("status", "updated_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_checkout_case_order_id" ON "checkout_case" ("order_id") WHERE order_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_checkout_case_telegram_chat_id" ON "checkout_case" ("telegram_chat_id") WHERE telegram_chat_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_checkout_case_payment_session_id_unique" ON "checkout_case" ("payment_session_id") WHERE payment_session_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_checkout_case_tx_hash_unique" ON "checkout_case" ("tx_hash") WHERE tx_hash IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_checkout_case_telegram_start_token_hash_unique" ON "checkout_case" ("telegram_start_token_hash") WHERE telegram_start_token_hash IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "checkout_case_event" ("id" text not null, "checkout_case_id" text not null, "actor_type" text check ("actor_type" in ('customer', 'telegram_customer', 'owner', 'system')) not null, "actor_id" text null, "event_type" text not null, "payload" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "checkout_case_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_checkout_case_event_checkout_case_id" ON "checkout_case_event" ("checkout_case_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_checkout_case_event_deleted_at" ON "checkout_case_event" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "checkout_case_event" add constraint "checkout_case_event_checkout_case_id_foreign" foreign key ("checkout_case_id") references "checkout_case" ("id") on update cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "checkout_case_event" drop constraint if exists "checkout_case_event_checkout_case_id_foreign";`);

    this.addSql(`drop table if exists "checkout_case" cascade;`);

    this.addSql(`drop table if exists "checkout_case_event" cascade;`);
  }

}
