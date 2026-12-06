import { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  MedusaError,
  ModuleRegistrationName,
  Modules,
} from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow,
  createProductCategoriesWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createStockLocationsWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows";

/**
 * 本機基線種子：只建立「台灣」與「中國」兩個銷售區的空店骨架。
 *
 * 這個腳本刻意不建立任何商品、庫存項目、庫存水位或訂單。它的用途是把
 * 本機開發資料庫重設為一個乾淨、可直接用上架工具灌入真實商品的狀態。
 *
 * 所有可調數值都由環境變數帶入，不寫死在程式碼中。全部操作都透過
 * Medusa 官方 workflow 或模組服務完成，不直接觸碰資料表。
 */

const REQUIRED_CONFIRMATION = "yes";

const readText = (name: string, fallback: string) => {
  const value = process.env[name]?.trim();
  return value && value.length ? value : fallback;
};

const readAmount = (name: string, fallback: number) => {
  const raw = process.env[name]?.trim();
  if (!raw || !raw.length) {
    return fallback;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `${name} must be a non-negative number. Received: ${raw}`,
    );
  }

  return parsed;
};

const readList = (name: string, fallback: string[]) => {
  const raw = process.env[name]?.trim();
  if (!raw || !raw.length) {
    return fallback;
  }

  const items = raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length);

  return items.length ? items : fallback;
};

export default async function localBaselineSeed({
  container,
}: {
  container: MedusaContainer;
}) {
  if (process.env.CONFIRM_LOCAL_BASELINE_SEED !== REQUIRED_CONFIRMATION) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Refusing to seed. Set CONFIRM_LOCAL_BASELINE_SEED=yes after taking a database backup.",
    );
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const link = container.resolve(ContainerRegistrationKeys.LINK);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const fulfillmentModuleService = container.resolve(
    ModuleRegistrationName.FULFILLMENT,
  );

  // 安全關卡：只在沒有營運資料的資料庫上執行。
  //
  // 注意：Medusa 的核心 migration 本來就會自動建立一個預設商店、預設銷售通路、
  // 一把公開金鑰與一個出貨設定檔。那是全新安裝的正常狀態，不算營運資料，
  // 因此這裡改為沿用它們，只檢查真正的營運資料是否存在。
  const [{ data: existingProducts }, { data: existingRegions }] =
    await Promise.all([
      query.graph({ entity: "product", fields: ["id"] }),
      query.graph({ entity: "region", fields: ["id"] }),
    ]);

  if (existingProducts.length || existingRegions.length) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `Refusing to seed: found ${existingProducts.length} product(s) and ${existingRegions.length} region(s). This seed only runs on a freshly migrated database with no business data.`,
    );
  }

  const config = {
    storeName: readText("SEED_STORE_NAME", "示範寄售商店"),
    salesChannelName: readText("SEED_SALES_CHANNEL_NAME", "預設銷售通路"),
    stockLocationName: readText("SEED_STOCK_LOCATION_NAME", "台灣倉庫"),
    stockLocationCity: readText("SEED_STOCK_LOCATION_CITY", "臺北市"),
    fulfillmentSetName: readText("SEED_FULFILLMENT_SET_NAME", "台灣出貨"),
    categories: readList("SEED_PRODUCT_CATEGORIES", [
      "內褲",
      "胸罩內衣",
      "襪子",
      "居家服",
      "其他",
    ]),
    shippingStandardTwd: readAmount("SEED_SHIPPING_STANDARD_TWD", 100),
    shippingStandardCny: readAmount("SEED_SHIPPING_STANDARD_CNY", 25),
    shippingExpressTwd: readAmount("SEED_SHIPPING_EXPRESS_TWD", 200),
    shippingExpressCny: readAmount("SEED_SHIPPING_EXPRESS_CNY", 50),
  };

  logger.warn(
    "運費為本機開發用預設值，不是經營者核定的正式費率。正式環境請以 configure:checkout-fulfillment 明確設定。",
  );

  logger.info("取得銷售通路與公開金鑰（沿用 Medusa 既有的，缺少才建立）...");
  const { data: existingSalesChannels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "name"],
  });

  let defaultSalesChannel: { id: string; name: string } | undefined =
    existingSalesChannels[0];
  if (!defaultSalesChannel) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: {
        salesChannelsData: [
          {
            name: config.salesChannelName,
            description: "貼身私物寄售前端通路",
          },
        ],
      },
    });
    defaultSalesChannel = result[0];
  } else {
    logger.info(`沿用既有銷售通路：${defaultSalesChannel.name}`);
  }
  if (!defaultSalesChannel) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "無法建立或取得預設銷售通路。",
    );
  }

  const { data: existingApiKeys } = await query.graph({
    entity: "api_key",
    fields: ["id", "title", "type", "token"],
  });

  let publishableApiKey:
    | { id: string; title: string; token: string }
    | undefined = existingApiKeys.find(
    (apiKey) => apiKey.type === "publishable",
  );
  if (!publishableApiKey) {
    const { result } = await createApiKeysWorkflow(container).run({
      input: {
        api_keys: [
          {
            title: "Default Publishable API Key",
            type: "publishable",
            created_by: "",
          },
        ],
      },
    });
    publishableApiKey = result[0];
  } else {
    logger.info(`沿用既有公開金鑰：${publishableApiKey.title}`);
  }
  if (!publishableApiKey) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "無法建立或取得公開金鑰。",
    );
  }

  await linkSalesChannelsToApiKeyWorkflow(container).run({
    input: {
      id: publishableApiKey.id,
      add: [defaultSalesChannel.id],
    },
  });

  logger.info("設定商店，預設幣別為新臺幣...");
  const { data: existingStores } = await query.graph({
    entity: "store",
    fields: ["id"],
  });

  if (existingStores.length !== 1) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Expected exactly one store after migration, found ${existingStores.length}.`,
    );
  }

  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: existingStores[0].id },
      update: {
        name: config.storeName,
        supported_currencies: [
          {
            currency_code: "twd",
            is_default: true,
            is_tax_inclusive: true,
          },
          {
            currency_code: "cny",
            is_default: false,
            is_tax_inclusive: true,
          },
        ],
        default_sales_channel_id: defaultSalesChannel.id,
      },
    },
  });

  logger.info("建立台灣與中國兩個銷售區...");
  const { data: availablePaymentProviders } = await query.graph({
    entity: "payment_provider",
    fields: ["id"],
  });
  const paymentProviderIds = availablePaymentProviders
    .map((provider) => provider.id)
    .filter((id) => ["pp_system_default", "pp_usdt-trc20_trc20"].includes(id));

  if (!paymentProviderIds.length) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "No usable payment provider is registered. Expected at least pp_system_default.",
    );
  }

  const { result: regionResult } = await createRegionsWorkflow(container).run({
    input: {
      regions: [
        {
          name: "台灣",
          currency_code: "twd",
          countries: ["tw"],
          automatic_taxes: true,
          is_tax_inclusive: true,
          payment_providers: paymentProviderIds,
        },
        {
          name: "中國",
          currency_code: "cny",
          countries: ["cn"],
          automatic_taxes: true,
          is_tax_inclusive: true,
          payment_providers: paymentProviderIds,
        },
      ],
    },
  });

  const taiwanRegion = regionResult.find(
    (region) => region.currency_code === "twd",
  );
  const chinaRegion = regionResult.find(
    (region) => region.currency_code === "cny",
  );

  if (!taiwanRegion || !chinaRegion) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Region creation did not return both the Taiwan and China regions.",
    );
  }

  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: existingStores[0].id },
      update: {
        default_region_id: taiwanRegion.id,
      },
    },
  });

  logger.info("建立台灣與中國稅務區...");
  await createTaxRegionsWorkflow(container).run({
    input: ["tw", "cn"].map((country_code) => ({
      country_code,
      provider_id: "tp_system",
    })),
  });

  logger.info("建立庫存地點（倉庫），不建立任何庫存...");
  const { result: stockLocationResult } = await createStockLocationsWorkflow(
    container,
  ).run({
    input: {
      locations: [
        {
          name: config.stockLocationName,
          address: {
            city: config.stockLocationCity,
            country_code: "TW",
            address_1: "",
          },
        },
      ],
    },
  });
  const stockLocation = stockLocationResult[0];

  await link.create({
    [Modules.STOCK_LOCATION]: {
      stock_location_id: stockLocation.id,
    },
    [Modules.FULFILLMENT]: {
      fulfillment_provider_id: "manual_manual",
    },
  });

  logger.info("建立台灣與中國配送區與運送選項...");
  const { data: shippingProfileResult } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  });
  const shippingProfile = shippingProfileResult[0];

  if (!shippingProfile) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "No default shipping profile found. Run medusa db:migrate before seeding.",
    );
  }

  const fulfillmentSet = await fulfillmentModuleService.createFulfillmentSets({
    name: config.fulfillmentSetName,
    type: "shipping",
    service_zones: [
      {
        name: "台灣配送",
        geo_zones: [{ country_code: "tw", type: "country" }],
      },
      {
        name: "中國配送",
        geo_zones: [{ country_code: "cn", type: "country" }],
      },
    ],
  });

  await link.create({
    [Modules.STOCK_LOCATION]: {
      stock_location_id: stockLocation.id,
    },
    [Modules.FULFILLMENT]: {
      fulfillment_set_id: fulfillmentSet.id,
    },
  });

  const zoneByName = new Map(
    fulfillmentSet.service_zones.map((zone) => [zone.name, zone.id]),
  );

  const shippingRules = [
    { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
    { attribute: "is_return", value: "false", operator: "eq" as const },
  ];

  await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: "台灣標準配送",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: zoneByName.get("台灣配送")!,
        shipping_profile_id: shippingProfile.id,
        type: {
          label: "台灣標準配送",
          description: "臺灣本島宅配，預計 2 至 3 個工作天送達。",
          code: "tw-standard",
        },
        prices: [
          { currency_code: "twd", amount: config.shippingStandardTwd },
          { region_id: taiwanRegion.id, amount: config.shippingStandardTwd },
        ],
        rules: shippingRules,
      },
      {
        name: "台灣快速配送",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: zoneByName.get("台灣配送")!,
        shipping_profile_id: shippingProfile.id,
        type: {
          label: "台灣快速配送",
          description: "臺灣本島，預計 24 小時內出貨。",
          code: "tw-express",
        },
        prices: [
          { currency_code: "twd", amount: config.shippingExpressTwd },
          { region_id: taiwanRegion.id, amount: config.shippingExpressTwd },
        ],
        rules: shippingRules,
      },
      {
        name: "中國標準配送",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: zoneByName.get("中國配送")!,
        shipping_profile_id: shippingProfile.id,
        type: {
          label: "中國標準配送",
          description: "中國大陸配送，時效依地區而定。",
          code: "cn-standard",
        },
        prices: [
          { currency_code: "cny", amount: config.shippingStandardCny },
          { region_id: chinaRegion.id, amount: config.shippingStandardCny },
        ],
        rules: shippingRules,
      },
      {
        name: "中國快速配送",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: zoneByName.get("中國配送")!,
        shipping_profile_id: shippingProfile.id,
        type: {
          label: "中國快速配送",
          description: "中國大陸加急配送。",
          code: "cn-express",
        },
        prices: [
          { currency_code: "cny", amount: config.shippingExpressCny },
          { region_id: chinaRegion.id, amount: config.shippingExpressCny },
        ],
        rules: shippingRules,
      },
    ],
  });

  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: {
      id: stockLocation.id,
      add: [defaultSalesChannel.id],
    },
  });

  logger.info("建立商品分類（不建立商品）...");
  await createProductCategoriesWorkflow(container).run({
    input: {
      product_categories: config.categories.map((name) => ({
        name,
        is_active: true,
      })),
    },
  });

  logger.info("===== 本機基線種子完成 =====");
  logger.info(`商店：${config.storeName}，預設幣別 TWD，另支援 CNY。`);
  logger.info(`銷售區：台灣（twd/tw）、中國（cny/cn）。沒有其他銷售區。`);
  logger.info(`庫存地點：${config.stockLocationName}，庫存為空。`);
  logger.info(`商品分類：${config.categories.join("、")}。`);
  logger.info("商品、庫存項目、庫存水位、訂單與購物車皆為 0 筆。");
  logger.info(
    `請把下列公開金鑰寫入 apps/storefront/.env.local 的 NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY：`,
  );
  logger.info(publishableApiKey.token);
}
