import { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  ModuleRegistrationName,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow,
  createCollectionsWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductOptionsWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  createStoresWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows";

export default async function initial_data_seed({
  container,
}: {
  container: MedusaContainer;
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const link = container.resolve(ContainerRegistrationKeys.LINK);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const fulfillmentModuleService = container.resolve(
    ModuleRegistrationName.FULFILLMENT,
  );

  const countries = ["gb", "de", "dk", "se", "fr", "es", "it"];

  logger.info("Seeding store data...");
  const {
    result: [defaultSalesChannel],
  } = await createSalesChannelsWorkflow(container).run({
    input: {
      salesChannelsData: [
        {
          name: "Default Sales Channel",
          description: "Secondhand clothing storefront channel",
        },
      ],
    },
  });

  const {
    result: [publishableApiKey],
  } = await createApiKeysWorkflow(container).run({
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

  await linkSalesChannelsToApiKeyWorkflow(container).run({
    input: {
      id: publishableApiKey.id,
      add: [defaultSalesChannel.id],
    },
  });

  const {
    result: [store],
  } = await createStoresWorkflow(container).run({
    input: {
      stores: [
        {
          name: "Secondhand Clothing Store",
          supported_currencies: [
            {
              currency_code: "eur",
              is_default: true,
            },
            {
              currency_code: "usd",
              is_default: false,
            },
          ],
          default_sales_channel_id: defaultSalesChannel.id,
        },
      ],
    },
  });

  logger.info("Seeding region data...");
  const { result: regionResult } = await createRegionsWorkflow(container).run({
    input: {
      regions: [
        {
          name: "Europe",
          currency_code: "eur",
          countries,
          payment_providers: ["pp_system_default"],
        },
      ],
    },
  });
  const region = regionResult[0];
  logger.info("Finished seeding regions.");

  logger.info("Seeding tax regions...");
  await createTaxRegionsWorkflow(container).run({
    input: countries.map((country_code) => ({
      country_code,
      provider_id: "tp_system",
    })),
  });
  logger.info("Finished seeding tax regions.");

  logger.info("Seeding stock location data...");
  const { result: stockLocationResult } = await createStockLocationsWorkflow(
    container,
  ).run({
    input: {
      locations: [
        {
          name: "Local Clothing Stock",
          address: {
            city: "Copenhagen",
            country_code: "DK",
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

  logger.info("Seeding fulfillment data...");
  // This is created by a migration script in core.
  const { data: shippingProfileResult } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  });
  const shippingProfile = shippingProfileResult[0];

  const fulfillmentSet = await fulfillmentModuleService.createFulfillmentSets({
    name: "European Warehouse delivery",
    type: "shipping",
    service_zones: [
      {
        name: "Europe",
        geo_zones: [
          {
            country_code: "gb",
            type: "country",
          },
          {
            country_code: "de",
            type: "country",
          },
          {
            country_code: "dk",
            type: "country",
          },
          {
            country_code: "se",
            type: "country",
          },
          {
            country_code: "fr",
            type: "country",
          },
          {
            country_code: "es",
            type: "country",
          },
          {
            country_code: "it",
            type: "country",
          },
        ],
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

  await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: "標準配送",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: fulfillmentSet.service_zones[0].id,
        shipping_profile_id: shippingProfile.id,
        type: {
          label: "標準配送",
          description: "預計 2 至 3 天送達。",
          code: "standard",
        },
        prices: [
          {
            currency_code: "usd",
            amount: 10,
          },
          {
            currency_code: "eur",
            amount: 10,
          },
          {
            region_id: region.id,
            amount: 10,
          },
        ],
        rules: [
          {
            attribute: "enabled_in_store",
            value: "true",
            operator: "eq",
          },
          {
            attribute: "is_return",
            value: "false",
            operator: "eq",
          },
        ],
      },
      {
        name: "快速配送",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: fulfillmentSet.service_zones[0].id,
        shipping_profile_id: shippingProfile.id,
        type: {
          label: "快速配送",
          description: "預計 24 小時內出貨。",
          code: "express",
        },
        prices: [
          {
            currency_code: "usd",
            amount: 10,
          },
          {
            currency_code: "eur",
            amount: 10,
          },
          {
            region_id: region.id,
            amount: 10,
          },
        ],
        rules: [
          {
            attribute: "enabled_in_store",
            value: "true",
            operator: "eq",
          },
          {
            attribute: "is_return",
            value: "false",
            operator: "eq",
          },
        ],
      },
    ],
  });
  logger.info("Finished seeding fulfillment data.");

  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: {
      id: stockLocation.id,
      add: [defaultSalesChannel.id],
    },
  });
  logger.info("Finished seeding stock location data.");

  logger.info("Seeding secondhand clothing product data...");
  const sampleImageHostUrl = process.env.SAMPLE_IMAGE_HOST_URL?.replace(
    /\/$/,
    "",
  );
  const sampleImage = (path: string, fallbackUrl: string) =>
    sampleImageHostUrl ? `${sampleImageHostUrl}/${path}` : fallbackUrl;

  const { result: categoryResult } = await createProductCategoriesWorkflow(
    container,
  ).run({
    input: {
      product_categories: [
        {
          name: "上身",
          is_active: true,
        },
        {
          name: "外套",
          is_active: true,
        },
        {
          name: "下身",
          is_active: true,
        },
        {
          name: "配件",
          is_active: true,
        },
      ],
    },
  });

  const { result: productOptionsResult } = await createProductOptionsWorkflow(
    container,
  ).run({
    input: {
      product_options: [
        {
          title: "件數",
          values: ["單件"],
        },
      ],
    },
  });
  const pieceOption = productOptionsResult.find((o) => o.title === "件數")!;

  await createProductsWorkflow(container).run({
    input: {
      products: [
        {
          title: "復古水洗牛仔外套",
          category_ids: [categoryResult.find((cat) => cat.name === "外套")!.id],
          description:
            "水洗藍復古牛仔外套採寬鬆直身剪裁，布料已穿得柔軟，接縫與袖口留有自然色落。保留前請查看衣況、平量尺寸與瑕疵說明。",
          handle: "vintage-denim-jacket",
          material: "棉質丹寧布",
          weight: 720,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          metadata: {
            condition: "復古衣況良好，結構完整",
            measurements: "肩寬 48 公分／胸寬 58 公分／衣長 66 公分",
            brand: "無品牌標示",
            color: "水洗藍色",
            flaws: "右袖口有輕微磨損",
            source_note: "範例商品；正式上線前請將圖片網址替換為自有圖床網址。",
            featured_hero_enabled: true,
            featured_hero_slot: 1,
            featured_hero_color: "#F8D94E",
          },
          images: [
            {
              url: sampleImage(
                "sample/vintage-denim-jacket-front.png",
                "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatshirt-vintage-front.png",
              ),
            },
          ],
          options: [{ id: pieceOption.id }],
          variants: [
            {
              title: "單件庫存",
              sku: "USED-JACKET-001",
              options: {
                件數: "單件",
              },
              prices: [
                {
                  amount: 48,
                  currency_code: "eur",
                },
                {
                  amount: 52,
                  currency_code: "usd",
                },
              ],
            },
          ],
          sales_channels: [
            {
              id: defaultSalesChannel.id,
            },
          ],
        },
        {
          title: "柔白亞麻襯衫",
          category_ids: [categoryResult.find((cat) => cat.name === "上身")!.id],
          description:
            "柔白色二手亞麻襯衫具有輕盈垂墜感，寬鬆剪裁適合溫暖季節單穿或作為薄外罩。布面保留亞麻自然紋理，下擺附近有一處細小淡痕。",
          handle: "soft-linen-shirt",
          material: "亞麻混紡",
          weight: 260,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          metadata: {
            condition: "衣況良好，布料柔軟",
            measurements: "肩寬 43 公分／胸寬 54 公分／衣長 70 公分",
            brand: "工作室樣衣",
            color: "自然白色",
            flaws: "下擺附近有一處細小淡痕",
            source_note: "型別刻意留空，供後續分類規劃。",
            featured_hero_enabled: true,
            featured_hero_slot: 2,
            featured_hero_color: "#C9B79D",
          },
          images: [
            {
              url: sampleImage(
                "sample/soft-linen-shirt-front.png",
                "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-white-front.png",
              ),
            },
          ],
          options: [{ id: pieceOption.id }],
          variants: [
            {
              title: "單件庫存",
              sku: "USED-SHIRT-001",
              options: {
                件數: "單件",
              },
              prices: [
                {
                  amount: 32,
                  currency_code: "eur",
                },
                {
                  amount: 35,
                  currency_code: "usd",
                },
              ],
            },
          ],
          sales_channels: [
            {
              id: defaultSalesChannel.id,
            },
          ],
        },
        {
          title: "炭灰棉質寬褲",
          category_ids: [categoryResult.find((cat) => cat.name === "下身")!.id],
          description:
            "炭灰色二手棉質寬褲採俐落寬直輪廓，斜紋布料厚度適中，適合日常重複穿著。口袋邊緣有自然褪色，其餘結構維持完整。",
          handle: "wide-cotton-trousers",
          material: "棉質斜紋布",
          weight: 520,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          metadata: {
            condition: "衣況良好，腰頭與口袋完整",
            measurements: "腰寬 39 公分／褲襠 33 公分／褲內長 70 公分",
            brand: "典藏基本款",
            color: "炭灰色",
            flaws: "口袋邊緣有輕微褪色",
            source_note: "單件庫存商品，請勿複製為不同尺寸款式。",
            featured_hero_enabled: true,
            featured_hero_slot: 3,
            featured_hero_color: "#8FA69D",
          },
          images: [
            {
              url: sampleImage(
                "sample/wide-cotton-trousers-front.png",
                "https://medusa-public-images.s3.eu-west-1.amazonaws.com/sweatpants-gray-front.png",
              ),
            },
          ],
          options: [{ id: pieceOption.id }],
          variants: [
            {
              title: "單件庫存",
              sku: "USED-TROUSERS-001",
              options: {
                件數: "單件",
              },
              prices: [
                {
                  amount: 38,
                  currency_code: "eur",
                },
                {
                  amount: 42,
                  currency_code: "usd",
                },
              ],
            },
          ],
          sales_channels: [
            {
              id: defaultSalesChannel.id,
            },
          ],
        },
        {
          title: "印花真絲方巾",
          category_ids: [categoryResult.find((cat) => cat.name === "配件")!.id],
          description:
            "小尺寸二手真絲方巾，適合繫在包款、領口或髮間作為點綴。布料輕盈、印花清楚，整體保存良好且沒有明顯瑕疵。",
          handle: "printed-silk-scarf",
          material: "真絲",
          weight: 80,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: shippingProfile.id,
          metadata: {
            condition: "保存良好",
            measurements: "約 52 公分 × 52 公分",
            brand: "無品牌標示",
            color: "深藍色／米白色",
            flaws: "沒有明顯瑕疵",
            source_note: "第一版商店使用的配件範例商品。",
          },
          images: [
            {
              url: sampleImage(
                "sample/printed-silk-scarf-front.png",
                "https://medusa-public-images.s3.eu-west-1.amazonaws.com/shorts-vintage-front.png",
              ),
            },
          ],
          options: [{ id: pieceOption.id }],
          variants: [
            {
              title: "單件庫存",
              sku: "USED-SCARF-001",
              options: {
                件數: "單件",
              },
              prices: [
                {
                  amount: 24,
                  currency_code: "eur",
                },
                {
                  amount: 26,
                  currency_code: "usd",
                },
              ],
            },
          ],
          sales_channels: [
            {
              id: defaultSalesChannel.id,
            },
          ],
        },
      ],
    },
  });
  logger.info("Finished seeding secondhand clothing product data.");

  logger.info("Seeding inventory levels.");

  const { data: inventoryItems } = await query.graph({
    entity: "inventory_item",
    fields: ["id"],
  });

  await createInventoryLevelsWorkflow(container).run({
    input: {
      inventory_levels: inventoryItems.map((item) => ({
        location_id: stockLocation.id,
        stocked_quantity: 1,
        inventory_item_id: item.id,
      })),
    },
  });

  logger.info("Finished seeding inventory levels data.");
}
