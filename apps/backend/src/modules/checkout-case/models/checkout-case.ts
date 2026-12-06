import { model } from "@medusajs/framework/utils";
import {
  checkoutCaseModes,
  checkoutCaseStatuses,
  checkoutPayerTypes,
} from "../types";
import CheckoutCaseEvent from "./checkout-case-event";

const CheckoutCase = model
  .define("checkout_case", {
    id: model.id().primaryKey(),
    cart_id: model.text().unique(),
    customer_id: model.text().index("IDX_checkout_case_customer_id"),
    order_id: model.text().nullable(),
    payment_session_id: model.text().nullable(),
    mode: model.enum([...checkoutCaseModes]).default("telegram_assisted"),
    status: model.enum([...checkoutCaseStatuses]).default("draft"),
    currency_code: model.text(),
    cart_total: model.bigNumber(),
    shipping_amount: model.bigNumber().nullable(),
    shipping_currency: model.text().nullable(),
    usdt_amount: model.text().nullable(),
    quote_rate: model.text().nullable(),
    quote_expires_at: model.dateTime().nullable(),
    tx_hash: model.text().nullable(),
    payer_type: model.enum([...checkoutPayerTypes]).nullable(),
    payer_name: model.text().nullable(),
    sender_address: model.text().nullable(),
    telegram_start_token_hash: model.text().nullable(),
    telegram_user_id: model.text().nullable(),
    telegram_chat_id: model.text().nullable(),
    telegram_username: model.text().nullable(),
    owner_message_id: model.text().nullable(),
    carrier: model.text().nullable(),
    tracking_number: model.text().nullable(),
    metadata: model.json().nullable(),
    events: model.hasMany(() => CheckoutCaseEvent, {
      mappedBy: "checkout_case",
    }),
  })
  .indexes([
    {
      on: ["status", "updated_at"],
    },
    {
      on: ["order_id"],
      unique: true,
      where: {
        order_id: {
          $ne: null,
        },
      },
    },
    {
      on: ["telegram_chat_id"],
      where: {
        telegram_chat_id: {
          $ne: null,
        },
      },
    },
    {
      on: ["payment_session_id"],
      unique: true,
      where: {
        payment_session_id: {
          $ne: null,
        },
      },
    },
    {
      on: ["tx_hash"],
      unique: true,
      where: {
        tx_hash: {
          $ne: null,
        },
      },
    },
    {
      on: ["telegram_start_token_hash"],
      unique: true,
      where: {
        telegram_start_token_hash: {
          $ne: null,
        },
      },
    },
  ]);

export default CheckoutCase;
