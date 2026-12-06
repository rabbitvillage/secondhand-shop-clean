import { Migration } from "@medusajs/framework/mikro-orm/migrations";
import { checkoutCaseOrderIdDuplicateCheckSql } from "../../../checkout/checkout-case-order-index";

export class Migration20260723000100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(checkoutCaseOrderIdDuplicateCheckSql);
    this.addSql('drop index if exists "IDX_checkout_case_order_id";');
    this.addSql(
      'create unique index if not exists "IDX_checkout_case_order_id_unique" on "checkout_case" ("order_id") where order_id is not null and deleted_at is null;',
    );
  }

  override async down(): Promise<void> {
    this.addSql('drop index if exists "IDX_checkout_case_order_id_unique";');
    this.addSql(
      'create index if not exists "IDX_checkout_case_order_id" on "checkout_case" ("order_id") where order_id is not null and deleted_at is null;',
    );
  }
}
