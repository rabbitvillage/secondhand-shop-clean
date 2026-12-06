import crypto from "node:crypto";
import {
  AbstractPaymentProvider,
  MedusaError,
  PaymentActions,
  PaymentSessionStatus,
} from "@medusajs/framework/utils";
import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types";
import {
  assertTrc20TransferWithinQuote,
  parseUsdtRates,
  quoteUsdtAmount,
  verifyTrc20Transfer,
} from "./tron";

type Trc20PaymentOptions = {
  walletAddress: string;
  contractAddress: string;
  tronGridBaseUrl?: string;
  tronGridApiKey?: string;
  ratesJson: string;
  quoteMinutes?: number;
};

type PaymentData = Record<string, unknown> & {
  invoice_id?: string;
  network?: string;
  wallet_address?: string;
  contract_address?: string;
  settlement_amount_usdt?: string;
  settlement_rate?: string;
  quote_expires_at?: string;
  tx_hash?: string;
  sender_address?: string;
  verification_status?: string;
};

class Trc20PaymentProviderService extends AbstractPaymentProvider<Trc20PaymentOptions> {
  static identifier = "usdt-trc20";

  constructor(
    container: Record<string, unknown>,
    options: Trc20PaymentOptions,
  ) {
    super(container, options);
  }

  static validateOptions(options: Record<string, unknown>) {
    const walletAddress = String(options.walletAddress || "");
    const contractAddress = String(options.contractAddress || "");

    if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(walletAddress)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "TRC20 收款地址設定不正確。",
      );
    }
    if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(contractAddress)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "TRC20 USDT 合約地址設定不正確。",
      );
    }

    parseUsdtRates(String(options.ratesJson || "{}"));
  }

  private get options() {
    return this.config;
  }

  private get publicData() {
    return {
      network: "TRC20",
      wallet_address: this.options.walletAddress,
      contract_address: this.options.contractAddress,
    };
  }

  async initiatePayment(
    input: InitiatePaymentInput,
  ): Promise<InitiatePaymentOutput> {
    const quote = quoteUsdtAmount(
      input.amount,
      input.currency_code,
      parseUsdtRates(this.options.ratesJson),
    );
    const quoteMinutes = Math.max(
      5,
      Math.min(24 * 60, Number(this.options.quoteMinutes || 30)),
    );

    return {
      id: crypto.randomUUID(),
      data: {
        ...this.publicData,
        invoice_id: crypto.randomUUID(),
        settlement_amount_usdt: quote.amount,
        settlement_rate: quote.rate,
        settlement_source_currency: input.currency_code.toLowerCase(),
        quote_expires_at: new Date(
          Date.now() + quoteMinutes * 60_000,
        ).toISOString(),
        verification_status: "awaiting_transaction",
      },
    };
  }

  async authorizePayment(
    input: AuthorizePaymentInput,
  ): Promise<AuthorizePaymentOutput> {
    const data = (input.data || {}) as PaymentData;
    const txHash = typeof data.tx_hash === "string" ? data.tx_hash : "";

    if (!txHash) {
      return {
        data,
        status: PaymentSessionStatus.PENDING_AUTHORIZATION,
      };
    }

    const result = await verifyTrc20Transfer({
      txHash,
      recipient: this.options.walletAddress,
      contractAddress: this.options.contractAddress,
      expectedAmount: String(data.settlement_amount_usdt || ""),
      apiBaseUrl: this.options.tronGridBaseUrl,
      apiKey: this.options.tronGridApiKey,
    });

    if (result.status === "pending") {
      return {
        data: {
          ...data,
          verification_status: "pending_confirmation",
          verification_message: result.reason,
        },
        status: PaymentSessionStatus.PENDING_AUTHORIZATION,
      };
    }

    if (result.status === "invalid") {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, result.reason);
    }

    assertTrc20TransferWithinQuote({
      quoteExpiresAt: data.quote_expires_at,
      blockTimestamp: result.blockTimestamp,
    });

    return {
      data: {
        ...data,
        tx_hash: result.txHash,
        sender_address: result.senderAddress,
        verification_status: "confirmed",
        verified_at: new Date().toISOString(),
        block_timestamp: result.blockTimestamp,
      },
      status: PaymentSessionStatus.AUTHORIZED,
    };
  }

  async getPaymentStatus(
    input: GetPaymentStatusInput,
  ): Promise<GetPaymentStatusOutput> {
    const data = (input.data || {}) as PaymentData;
    if (data.verification_status === "confirmed") {
      return { status: PaymentSessionStatus.AUTHORIZED, data };
    }
    if (!data.tx_hash) {
      return { status: PaymentSessionStatus.PENDING_AUTHORIZATION, data };
    }

    const authorization = await this.authorizePayment({
      ...input,
      data,
    } as AuthorizePaymentInput);
    return { status: authorization.status, data: authorization.data };
  }

  async updatePayment(
    input: UpdatePaymentInput,
  ): Promise<UpdatePaymentOutput> {
    const next = await this.initiatePayment(input as InitiatePaymentInput);
    return { data: next.data };
  }

  async retrievePayment(
    input: RetrievePaymentInput,
  ): Promise<RetrievePaymentOutput> {
    return input.data || {};
  }

  async deletePayment(
    input: DeletePaymentInput,
  ): Promise<DeletePaymentOutput> {
    return { data: input.data || {} };
  }

  async capturePayment(
    input: CapturePaymentInput,
  ): Promise<CapturePaymentOutput> {
    return { data: input.data || {} };
  }

  async cancelPayment(
    input: CancelPaymentInput,
  ): Promise<CancelPaymentOutput> {
    return {
      data: {
        ...(input.data || {}),
        verification_status: "canceled",
      },
    };
  }

  async refundPayment(
    _input: RefundPaymentInput,
  ): Promise<RefundPaymentOutput> {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "USDT 退款必須由管理者人工處理並留下鏈上交易紀錄。",
    );
  }

  async getWebhookActionAndData(
    _data: ProviderWebhookPayload["payload"],
  ): Promise<WebhookActionResult> {
    return {
      action: PaymentActions.NOT_SUPPORTED,
    };
  }
}

export default Trc20PaymentProviderService;
