type CheckoutCaseQuote = {
  status: string;
  currency_code: string;
  cart_total: string | number;
  shipping_amount?: string | number | null;
  shipping_currency?: string | null;
  usdt_amount?: string | null;
  carrier?: string | null;
  tracking_number?: string | null;
};

const statusLabels: Record<string, string> = {
  draft: "準備中",
  awaiting_telegram: "等待連結 Telegram",
  negotiating: "正在商量交易與配送",
  awaiting_shipping_quote: "等待配送報價",
  awaiting_payment: "等待付款",
  payment_review: "正在核對鏈上付款",
  paid: "已確認收款",
  ready_to_ship: "準備出貨",
  shipped: "已出貨",
  completed: "已完成",
  canceled: "已取消",
  expired: "已過期",
};

export const formatCheckoutQuoteSummary = ({
  reference,
  checkoutCase,
}: {
  reference: string;
  checkoutCase: CheckoutCaseQuote;
}) => {
  const lines = [
    `訂單編號：${reference.toUpperCase()}`,
    `交易狀態：${statusLabels[checkoutCase.status] || checkoutCase.status}`,
    `商品金額：${checkoutCase.cart_total} ${checkoutCase.currency_code.toUpperCase()}`,
    checkoutCase.shipping_amount !== null &&
    checkoutCase.shipping_amount !== undefined
      ? `配送費：${checkoutCase.shipping_amount} ${(checkoutCase.shipping_currency || checkoutCase.currency_code).toUpperCase()}`
      : "配送費：待確認",
  ];

  if (checkoutCase.usdt_amount) {
    lines.push(`USDT 應付金額：${checkoutCase.usdt_amount} USDT`);
  }
  if (checkoutCase.carrier) {
    lines.push(`承運商：${checkoutCase.carrier}`);
  }
  if (checkoutCase.tracking_number) {
    lines.push(`追蹤碼：${checkoutCase.tracking_number}`);
  }

  return lines.join("\n");
};
