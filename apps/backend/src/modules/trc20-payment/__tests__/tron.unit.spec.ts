import {
  assertTrc20TransferWithinQuote,
  parseUsdtRates,
  quoteUsdtAmount,
  verifyTrc20Transfer,
} from "../tron";

describe("USDT TRC20 報價與鏈上核對", () => {
  it("依設定匯率產生六位小數且向上取整的 USDT 金額", () => {
    const rates = parseUsdtRates(
      JSON.stringify({ twd: 0.03125, cny: 0.14, usd: 1 }),
    );

    expect(quoteUsdtAmount(321, "TWD", rates)).toEqual({
      rate: "0.03125",
      amount: "10.031250",
    });
  });

  it("沒有對應幣別匯率時拒絕建立報價", () => {
    expect(() => quoteUsdtAmount(10, "EUR", { usd: 1 })).toThrow(
      "目前未設定 EUR 的 USDT 匯率",
    );
  });

  it("只接受已確認、合約與收款地址及金額都一致的轉帳", async () => {
    const txHash = "a".repeat(64);
    const contractAddress = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";
    const recipient = "TRecipientAddressForUnitTest";
    const fetchImpl = jest.fn(
      async () =>
        new Response(
          JSON.stringify({
            success: true,
            data: [
              {
                event_name: "Transfer",
                contract_address: contractAddress,
                transaction_id: txHash,
                block_timestamp: 123456,
                result: {
                  from: "TSender11111111111111111111111111111",
                  to: recipient,
                  value: "10031250",
                },
              },
            ],
          }),
          { status: 200 },
        ),
    ) as typeof fetch;

    await expect(
      verifyTrc20Transfer({
        txHash,
        recipient,
        contractAddress,
        expectedAmount: "10.031250",
        fetchImpl,
      }),
    ).resolves.toMatchObject({
      status: "confirmed",
      txHash,
      recipient,
      amount: "10.031250",
    });
  });

  it("交易尚未被查到時保留為等待確認，不誤判收款", async () => {
    const fetchImpl = jest.fn(
      async () => new Response(null, { status: 404 }),
    ) as typeof fetch;

    await expect(
      verifyTrc20Transfer({
        txHash: "b".repeat(64),
        recipient: "TRecipientAddressForUnitTest",
        contractAddress: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t",
        expectedAmount: "1.000000",
        fetchImpl,
      }),
    ).resolves.toEqual({
      status: "pending",
      reason: "尚未查到已確認交易，請稍後再試。",
    });
  });

  it("報價期限後重查時，仍接受期限內發生的鏈上交易", () => {
    expect(() =>
      assertTrc20TransferWithinQuote({
        quoteExpiresAt: "2026-07-23T12:00:00.000Z",
        blockTimestamp: Date.parse("2026-07-23T11:59:59.000Z"),
      }),
    ).not.toThrow();
  });

  it("拒絕報價期限後才發生的鏈上交易", () => {
    expect(() =>
      assertTrc20TransferWithinQuote({
        quoteExpiresAt: "2026-07-23T12:00:00.000Z",
        blockTimestamp: Date.parse("2026-07-23T12:00:00.001Z"),
      }),
    ).toThrow("鏈上付款時間晚於");
  });

  it("缺少區塊時間時保留為可重試錯誤", () => {
    expect(() =>
      assertTrc20TransferWithinQuote({
        quoteExpiresAt: "2026-07-23T12:00:00.000Z",
        blockTimestamp: null,
      }),
    ).toThrow("請稍後重試");
  });
});
