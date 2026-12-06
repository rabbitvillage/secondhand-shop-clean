import { MedusaError } from "@medusajs/framework/utils";

const DEFAULT_TRONGRID_BASE_URL = "https://api.trongrid.io";

export type Trc20VerificationInput = {
  txHash: string;
  recipient: string;
  contractAddress: string;
  expectedAmount: string;
  apiBaseUrl?: string;
  apiKey?: string;
  fetchImpl?: typeof fetch;
};

export type Trc20VerificationResult =
  | {
      status: "confirmed";
      txHash: string;
      senderAddress: string | null;
      recipient: string;
      amount: string;
      blockTimestamp: number | null;
    }
  | {
      status: "pending";
      reason: string;
    }
  | {
      status: "invalid";
      reason: string;
    };

export const assertTrc20TransferWithinQuote = ({
  quoteExpiresAt,
  blockTimestamp,
}: {
  quoteExpiresAt?: string;
  blockTimestamp: number | null;
}) => {
  if (!quoteExpiresAt) {
    return;
  }

  const expiryTimestamp = Date.parse(quoteExpiresAt);
  if (!Number.isFinite(expiryTimestamp)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "USDT 報價到期時間格式不正確。",
    );
  }
  if (
    blockTimestamp === null ||
    !Number.isFinite(blockTimestamp) ||
    blockTimestamp <= 0
  ) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "鏈上交易已確認，但暫時無法取得區塊時間，請稍後重試。",
    );
  }
  if (blockTimestamp > expiryTimestamp) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "鏈上付款時間晚於 USDT 報價期限，請重新建立付款工作階段。",
    );
  }
};

type TronEvent = {
  event_name?: string;
  contract_address?: string;
  transaction_id?: string;
  block_timestamp?: number;
  _unconfirmed?: boolean;
  result?: Record<string, string>;
};

type TronEventsResponse = {
  success?: boolean;
  data?: TronEvent[];
};

const normalizeAddress = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

const normalizeAmount = (value: string) => {
  if (!/^\d+(?:\.\d+)?$/.test(value)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "付款金額格式不正確。",
    );
  }

  const [integer, fraction = ""] = value.split(".");
  return `${BigInt(integer)}.${fraction.padEnd(6, "0").slice(0, 6)}`;
};

const atomicToUsdt = (value: string) => {
  if (!/^\d+$/.test(value)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "鏈上 USDT 數量格式不正確。",
    );
  }

  const padded = value.padStart(7, "0");
  const integer = padded.slice(0, -6);
  const fraction = padded.slice(-6);
  return `${BigInt(integer)}.${fraction}`;
};

const getResultValue = (
  result: Record<string, string> | undefined,
  names: string[],
) => {
  for (const name of names) {
    const value = result?.[name];
    if (value) {
      return value;
    }
  }
  return "";
};

export async function verifyTrc20Transfer({
  txHash,
  recipient,
  contractAddress,
  expectedAmount,
  apiBaseUrl = DEFAULT_TRONGRID_BASE_URL,
  apiKey,
  fetchImpl = fetch,
}: Trc20VerificationInput): Promise<Trc20VerificationResult> {
  if (!/^[a-fA-F0-9]{64}$/.test(txHash)) {
    return { status: "invalid", reason: "交易雜湊格式不正確。" };
  }

  const url = new URL(
    `/v1/transactions/${txHash.toLowerCase()}/events`,
    apiBaseUrl,
  );
  url.searchParams.set("only_confirmed", "true");

  const response = await fetchImpl(url, {
    headers: apiKey
      ? {
          "TRON-PRO-API-KEY": apiKey,
        }
      : undefined,
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    if (response.status === 404) {
      return {
        status: "pending",
        reason: "尚未查到已確認交易，請稍後再試。",
      };
    }

    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `TronGrid 查詢失敗（HTTP ${response.status}）。`,
    );
  }

  const body = (await response.json()) as TronEventsResponse;
  const transfer = (body.data || []).find(
    (event) =>
      event.event_name === "Transfer" &&
      normalizeAddress(event.contract_address) === contractAddress &&
      event.transaction_id?.toLowerCase() === txHash.toLowerCase() &&
      event._unconfirmed !== true,
  );

  if (!transfer) {
    return {
      status: "pending",
      reason: "交易尚未確認，或尚未出現 USDT 轉帳事件。",
    };
  }

  const to = normalizeAddress(
    getResultValue(transfer.result, ["to", "_to"]),
  );
  const from =
    normalizeAddress(
      getResultValue(transfer.result, ["from", "_from"]),
    ) || null;
  const rawValue = getResultValue(transfer.result, ["value", "_value"]);

  if (to !== recipient) {
    return { status: "invalid", reason: "交易收款地址與本店地址不一致。" };
  }

  let actualAmount: string;
  try {
    actualAmount = atomicToUsdt(rawValue);
  } catch {
    return { status: "invalid", reason: "無法解析鏈上 USDT 數量。" };
  }

  if (actualAmount !== normalizeAmount(expectedAmount)) {
    return {
      status: "invalid",
      reason: `實收 ${actualAmount} USDT，與應付 ${normalizeAmount(
        expectedAmount,
      )} USDT 不一致。`,
    };
  }

  return {
    status: "confirmed",
    txHash: txHash.toLowerCase(),
    senderAddress: from,
    recipient: to,
    amount: actualAmount,
    blockTimestamp: transfer.block_timestamp || null,
  };
}

export function parseUsdtRates(value: string | undefined) {
  let parsed: unknown;

  try {
    parsed = JSON.parse(value || "{}");
  } catch {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "USDT_RATES_JSON 必須是合法 JSON。",
    );
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "USDT_RATES_JSON 必須是幣別對匯率的物件。",
    );
  }

  const rates: Record<string, number> = {};
  for (const [currency, rawRate] of Object.entries(parsed)) {
    const code = currency.toLowerCase();
    const rate = Number(rawRate);
    if (!/^[a-z]{3}$/.test(code) || !Number.isFinite(rate) || rate <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `USDT 匯率設定不正確：${currency}`,
      );
    }
    rates[code] = rate;
  }

  return rates;
}

export function quoteUsdtAmount(
  amount: unknown,
  currencyCode: string,
  rates: Record<string, number>,
) {
  const numericAmount =
    typeof amount === "object" &&
    amount !== null &&
    "numeric" in amount &&
    typeof (amount as { numeric?: unknown }).numeric === "string"
      ? Number((amount as { numeric: string }).numeric)
      : Number(amount);
  const rate = rates[currencyCode.toLowerCase()];

  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "訂單金額必須大於零。",
    );
  }
  if (!rate) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `目前未設定 ${currencyCode.toUpperCase()} 的 USDT 匯率。`,
    );
  }

  return {
    rate: rate.toString(),
    amount: (Math.ceil(numericAmount * rate * 1_000_000) / 1_000_000).toFixed(
      6,
    ),
  };
}
