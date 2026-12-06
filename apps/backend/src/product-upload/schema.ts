import {
  LocalizedText,
  ProductUploadCurrency,
  ProductUploadFieldDefinition,
  ProductUploadSchema,
} from "./types";

export const PRODUCT_UPLOAD_CONTRACT_VERSION = 1;
export const PRODUCT_UPLOAD_FIELD_SCHEMA_VERSION = 4;
export const PRODUCT_UPLOAD_MAX_IMAGES = 12;
export const PRODUCT_UPLOAD_MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const text = (zhHant: string, zhHans: string): LocalizedText => ({
  zhHant,
  zhHans,
});

export const productUploadFields: ProductUploadFieldDefinition[] = [
  {
    id: "type",
    label: text("商品類型", "商品类型"),
    help: text("依商品實際類型自由填寫。", "依商品实际类型自由填写。"),
    placeholder: text("例如：背心、洋裝或其他自訂類型", "例如：背心、连衣裙或其他自定义类型"),
    kind: "text",
    required: true,
  },
  {
    id: "brand",
    label: text("品牌", "品牌"),
    help: text("沒有品牌標示時可以留空。", "没有品牌标示时可以留空。"),
    placeholder: text("例如：無品牌標示", "例如：无品牌标示"),
    kind: "text",
    required: false,
  },
  {
    id: "material",
    label: text("材質", "材质"),
    help: text("填寫主要材質或材質組合。", "填写主要材质或材质组合。"),
    placeholder: text("例如：棉、蕾絲、莫代爾或冰絲", "例如：棉、蕾丝、莫代尔或冰丝"),
    kind: "text",
    required: true,
  },
  {
    id: "size",
    label: text("尺寸", "尺寸"),
    help: text(
      "可直接輸入，也可選擇目前的建議尺寸。",
      "可直接输入，也可选择目前的建议尺寸。",
    ),
    placeholder: text("例如：M、L、XL 或均碼", "例如：M、L、XL 或均码"),
    kind: "suggestion",
    required: true,
    options: [
      { value: "M", label: text("M", "M") },
      { value: "L", label: text("L", "L") },
      { value: "XL", label: text("XL", "XL") },
      { value: "均碼", label: text("均碼", "均码") },
    ],
  },
  {
    id: "color",
    label: text("顏色", "颜色"),
    help: text("填寫主要顏色，可補充色調。", "填写主要颜色，可补充色调。"),
    placeholder: text("例如：黑色、白色或粉色", "例如：黑色、白色或粉色"),
    kind: "text",
    required: true,
  },
  {
    id: "wear_duration",
    label: text("連續穿著時間", "连续穿着时间"),
    help: text("填寫實際連續穿著天數，也可選擇建議區間。", "填写实际连续穿着天数，也可选择建议区间。"),
    placeholder: text("例如：1–2 天、3–5 天或 7 天以上", "例如：1–2 天、3–5 天或 7 天以上"),
    kind: "suggestion",
    required: true,
    options: [
      { value: "1–2 天", label: text("1–2 天", "1–2 天") },
      { value: "3–5 天", label: text("3–5 天", "3–5 天") },
      { value: "7 天以上", label: text("7 天以上", "7 天以上") },
    ],
  },
  {
    id: "washing_status",
    label: text("清洗狀態", "清洗状态"),
    help: text("選擇商品目前最符合的清洗狀態。", "选择商品目前最符合的清洗状态。"),
    placeholder: text("請選擇清洗狀態", "请选择清洗状态"),
    kind: "choice",
    required: true,
    options: [
      { value: "未清洗", label: text("未清洗", "未清洗") },
      { value: "輕微清洗", label: text("輕微清洗", "轻微清洗") },
      { value: "已清洗", label: text("已清洗", "已清洗") },
    ],
  },
  {
    id: "scent_intensity",
    label: text("味道強度", "味道强度"),
    help: text("選擇目前可感受到的味道強度。", "选择目前可感受到的味道强度。"),
    placeholder: text("請選擇味道強度", "请选择味道强度"),
    kind: "choice",
    required: true,
    options: [
      { value: "淡淡原味", label: text("淡淡原味", "淡淡原味") },
      { value: "中等", label: text("中等", "中等") },
      { value: "濃郁強烈", label: text("濃郁強烈", "浓郁强烈") },
    ],
  },
  {
    id: "scent_description",
    label: text("味道描述", "味道描述"),
    help: text("以實際感受描述主要味道與氣味特徵。", "以实际感受描述主要味道与气味特征。"),
    placeholder: text("請描述商品目前的氣味特徵", "请描述商品目前的气味特征"),
    kind: "textarea",
    required: true,
  },
  {
    id: "condition",
    label: text("商品狀況", "商品状况"),
    help: text("說明整體保存情形與使用痕跡。", "说明整体保存情形与使用痕迹。"),
    placeholder: text("請描述整體保存狀況與使用痕跡", "请描述整体保存状况与使用痕迹"),
    kind: "textarea",
    required: true,
  },
  {
    id: "measurements",
    label: text("實際尺寸", "实际尺寸"),
    help: text("依商品類型記錄適用的實際量測結果。", "依商品类型记录适用的实际测量结果。"),
    placeholder: text("例如：腰圍、襠部寬度或胸圍", "例如：腰围、裆部宽度或胸围"),
    kind: "textarea",
    required: false,
  },
  {
    id: "visible_marks",
    label: text("可見痕跡", "可见痕迹"),
    help: text("如實記錄可見痕跡；沒有時也請明確填寫。", "如实记录可见痕迹；没有时也请明确填写。"),
    placeholder: text("沒有時請填寫：乾淨無明顯痕跡", "没有时请填写：干净无明显痕迹"),
    kind: "textarea",
    required: true,
  },
  {
    id: "flaws",
    label: text("瑕疵說明", "瑕疵说明"),
    help: text("記錄其他瑕疵或特殊情況；沒有時請明確填寫。", "记录其他瑕疵或特殊情况；没有时请明确填写。"),
    placeholder: text("例如：線頭或破損；沒有則填寫無明顯瑕疵", "例如：线头或破损；没有则填写无明显瑕疵"),
    kind: "textarea",
    required: true,
  },
  {
    id: "source_note",
    label: text("來源備註", "来源备注"),
    help: text("可補充商品來源、穿著情境或賣家備註。", "可补充商品来源、穿着情境或卖家备注。"),
    placeholder: text("例如：日常穿著或健身後穿著", "例如：日常穿着或健身后穿着"),
    kind: "textarea",
    required: false,
  },
  {
    id: "ship_from",
    label: text("出貨地", "发货地"),
    help: text(
      "填寫實際出貨的國家、城市或倉點，供配送報價判斷。",
      "填写实际发货的国家、城市或仓点，供配送报价判断。",
    ),
    placeholder: text("例如：台灣台北", "例如：中国台湾台北"),
    kind: "text",
    required: false,
  },
  {
    id: "parcel_weight_g",
    label: text("包裹重量（公克）", "包裹重量（克）"),
    help: text(
      "填寫含基本包材的預估重量；尚未量測可留空，之後由店主報價。",
      "填写含基本包装的预估重量；尚未测量可留空，之后由店主报价。",
    ),
    placeholder: text("例如：350", "例如：350"),
    kind: "text",
    required: false,
  },
  {
    id: "parcel_dimensions_cm",
    label: text("包裹尺寸（公分）", "包裹尺寸（厘米）"),
    help: text(
      "依序填寫長、寬、高，供承運商材積計算。",
      "依次填写长、宽、高，供承运商体积计算。",
    ),
    placeholder: text("例如：30 × 22 × 5", "例如：30 × 22 × 5"),
    kind: "text",
    required: false,
  },
  {
    id: "shipping_restrictions",
    label: text("配送限制", "配送限制"),
    help: text(
      "記錄不可配送地區、特殊包裝或必須先人工確認的條件。",
      "记录不可配送地区、特殊包装或必须先人工确认的条件。",
    ),
    placeholder: text(
      "例如：海外配送須先以 Telegram 確認",
      "例如：海外配送须先以 Telegram 确认",
    ),
    kind: "textarea",
    required: false,
  },
];

const currencyLabels: Record<string, LocalizedText> = {
  eur: text("歐元（EUR）", "欧元（EUR）"),
  usd: text("美元（USD）", "美元（USD）"),
  twd: text("新臺幣（TWD）", "新台币（TWD）"),
  cny: text("人民幣（CNY）", "人民币（CNY）"),
  jpy: text("日圓（JPY）", "日元（JPY）"),
};

const getCurrencyCodes = () => {
  const configured =
    process.env.PRODUCT_UPLOAD_CURRENCIES || "cny,twd,usd";
  const codes = configured
    .split(",")
    .map((code) => code.trim().toLowerCase())
    .filter((code) => /^[a-z]{3}$/.test(code));

  return [...new Set(codes.length ? codes : ["twd"])];
};

export const getProductUploadCurrencies = (): ProductUploadCurrency[] =>
  getCurrencyCodes().map((code) => ({
    code,
    label:
      currencyLabels[code] ||
      text(`${code.toUpperCase()} 幣別`, `${code.toUpperCase()} 币种`),
  }));

export const getProductUploadSchema = (): ProductUploadSchema => {
  const currencies = getProductUploadCurrencies();
  const configuredDefault = (
    process.env.PRODUCT_UPLOAD_DEFAULT_CURRENCY || "twd"
  ).toLowerCase();
  const defaultCurrency = currencies.some(
    (currency) => currency.code === configuredDefault,
  )
    ? configuredDefault
    : currencies[0].code;

  return {
    contractVersion: PRODUCT_UPLOAD_CONTRACT_VERSION,
    fieldSchemaVersion: PRODUCT_UPLOAD_FIELD_SCHEMA_VERSION,
    maxImages: PRODUCT_UPLOAD_MAX_IMAGES,
    maxImageBytes: PRODUCT_UPLOAD_MAX_IMAGE_BYTES,
    defaultCurrency,
    currencies,
    fields: productUploadFields,
  };
};
