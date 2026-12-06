import {
  formatOwnerOrderCard,
  formatPendingCaseList,
  loadOrderForCard,
  nextActionHint,
  PENDING_CASE_STATUSES,
} from "../order-card";

const baseCase = {
  id: "cc_01TEST",
  order_id: "order_01TEST",
  status: "awaiting_payment",
  currency_code: "twd",
  cart_total: 680,
  shipping_amount: 60,
  shipping_currency: "twd",
  usdt_amount: null,
  carrier: null,
  tracking_number: null,
  metadata: { public_order_reference: "SHOP-20260728-000001" },
};

const baseOrder = {
  id: "order_01TEST",
  display_id: 1,
  created_at: "2026-07-28T00:00:00.000Z",
  email: "buyer@example.com",
  items: [{ title: "靛藍工裝外套", quantity: 1 }],
  shipping_address: {
    first_name: "小明",
    last_name: "王",
    phone: "0912345678",
    address_1: "測試路 1 號",
    address_2: null,
    city: "台北市",
    province: "台灣",
    postal_code: "100",
    country_code: "tw",
  },
};

describe("formatOwnerOrderCard", () => {
  it("完整資料時帶齊編號、狀態、商品、金額、收件與下一步", () => {
    const card = formatOwnerOrderCard({
      checkoutCase: baseCase,
      order: baseOrder,
    });
    expect(card).toContain("訂單 SHOP-20260728-000001（案件 cc_01TEST）");
    expect(card).toContain("狀態：等待付款");
    expect(card).toContain("・靛藍工裝外套 ×1");
    expect(card).toContain("商品金額：680 TWD");
    expect(card).toContain("配送費：60 TWD");
    expect(card).toContain("收件人：王小明（0912345678）");
    expect(card).toContain("地址：100 台灣 台北市 測試路 1 號［TW］");
    expect(card).toContain("下一步：查到可核實入帳後：/paid SHOP-20260728-000001");
  });

  it("沒有正式訂單時退化為案件卡且不噴錯", () => {
    const card = formatOwnerOrderCard({
      checkoutCase: { ...baseCase, order_id: null, metadata: null },
      order: null,
    });
    expect(card).toContain("案件 cc_01TEST（尚未連結正式訂單）");
    expect(card).toContain("下一步：");
    expect(card).toContain("cc_01TEST");
  });

  it("已出貨時顯示物流並提示 /done 結案", () => {
    const card = formatOwnerOrderCard({
      checkoutCase: {
        ...baseCase,
        status: "shipped",
        carrier: "黑貓",
        tracking_number: "TW123",
      },
      order: baseOrder,
    });
    expect(card).toContain("物流：黑貓／TW123");
    expect(card).toContain("/done SHOP-20260728-000001");
  });

  it("USDT 案件顯示應付 USDT 金額", () => {
    const card = formatOwnerOrderCard({
      checkoutCase: { ...baseCase, usdt_amount: "21.94" },
      order: baseOrder,
    });
    expect(card).toContain("USDT 應付：21.94 USDT");
  });
});

describe("nextActionHint", () => {
  it("各狀態都有下一步且指令帶入編號", () => {
    expect(nextActionHint("awaiting_shipping_quote", "R1")).toContain(
      "/setquote R1",
    );
    expect(nextActionHint("awaiting_payment", "R1")).toContain("/paid R1");
    expect(nextActionHint("payment_review", "R1")).toContain("/paid R1");
    expect(nextActionHint("paid", "R1")).toContain("/ship R1");
    expect(nextActionHint("ready_to_ship", "R1")).toContain("/ship R1");
    expect(nextActionHint("shipped", "R1")).toContain("/done R1");
    expect(nextActionHint("completed", "R1")).toContain("結案");
  });
});

describe("formatPendingCaseList", () => {
  it("空清單回覆沒有待辦", () => {
    expect(formatPendingCaseList([])).toBe("目前沒有待辦案件。");
  });

  it("列出案件時附狀態與下一步，超過上限會註明", () => {
    const cases = Array.from({ length: 12 }, (_, index) => ({
      ...baseCase,
      id: `cc_${index}`,
      metadata: { public_order_reference: `SHOP-20260728-00000${index}` },
    }));
    const text = formatPendingCaseList(cases, 10);
    expect(text).toContain("待辦案件 12 件（只顯示前 10 件）：");
    expect(text).toContain("SHOP-20260728-000000｜等待付款");
    expect(text).toContain("/paid SHOP-20260728-000000");
    expect(text).not.toContain("SHOP-20260728-0000011");
  });

  it("待辦狀態涵蓋出貨後未結案的案件", () => {
    expect(PENDING_CASE_STATUSES).toContain("shipped");
    expect(PENDING_CASE_STATUSES).not.toContain("completed");
    expect(PENDING_CASE_STATUSES).not.toContain("canceled");
  });
});

describe("loadOrderForCard", () => {
  it("查詢失敗時回 null 讓卡片退化", async () => {
    const order = await loadOrderForCard({
      query: {
        graph: async () => {
          throw new Error("query down");
        },
      },
      orderId: "order_x",
    });
    expect(order).toBeNull();
  });

  it("沒有訂單編號時直接回 null 不查詢", async () => {
    let called = false;
    const order = await loadOrderForCard({
      query: {
        graph: async () => {
          called = true;
          return { data: [] };
        },
      },
      orderId: null,
    });
    expect(order).toBeNull();
    expect(called).toBe(false);
  });
});
