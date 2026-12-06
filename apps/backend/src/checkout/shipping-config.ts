import { MedusaError } from "@medusajs/framework/utils";

export const MANUAL_QUOTE_SHIPPING_OPTION_NAME = "國際配送（運費另計）";

export type ShippingSetting =
  | {
      kind: "fixed";
      amount: number;
    }
  | {
      kind: "manual_quote";
    };

export const selectConfiguredRecord = <
  TRecord extends { id: string; name: string },
>({
  records,
  configuredName,
  label,
}: {
  records: TRecord[];
  configuredName?: string;
  label: string;
}) => {
  const name = configuredName?.trim();
  if (name) {
    const matched = records.find((record) => record.name === name);
    if (!matched) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `找不到指定的${label}：${name}。`,
      );
    }
    return matched;
  }

  if (records.length !== 1) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `未指定${label}名稱，且目前共有 ${records.length} 筆，無法安全自動選取。`,
    );
  }
  return records[0];
};

export const parseShippingSetting = (
  name: string,
  value: string | undefined,
  options?: { allowManualQuote?: boolean },
): ShippingSetting => {
  const normalized = value?.trim().toLowerCase();
  if (options?.allowManualQuote && normalized === "manual") {
    return { kind: "manual_quote" };
  }

  const amount = Number(normalized);
  if (!normalized || !Number.isFinite(amount) || amount < 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `${name} 必須是大於或等於零的配送金額${
        options?.allowManualQuote ? "，或設定為 manual" : ""
      }。`,
    );
  }

  return { kind: "fixed", amount };
};

export const isManualQuoteShippingName = (value: string | null | undefined) =>
  value === MANUAL_QUOTE_SHIPPING_OPTION_NAME;

export const requiresManualShippingQuote = (
  methods: Array<{ name?: string | null }> | null | undefined,
) => Boolean(methods?.some((method) => isManualQuoteShippingName(method.name)));

export const assertUsdtAllowedForShipping = (
  methods: Array<{ name?: string | null }> | null | undefined,
) => {
  if (requiresManualShippingQuote(methods)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "國際運費另計訂單必須先透過 Telegram 取得人工報價，不能直接使用 USDT 自助付款。",
    );
  }
};
