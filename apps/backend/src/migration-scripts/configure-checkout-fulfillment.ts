import { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  MedusaError,
  ModuleRegistrationName,
  Modules,
} from "@medusajs/framework/utils";
import { createShippingOptionsWorkflow } from "@medusajs/medusa/core-flows";
import {
  MANUAL_QUOTE_SHIPPING_OPTION_NAME,
  parseShippingSetting,
  selectConfiguredRecord,
} from "../checkout/shipping-config";

const CONFIRMATION = "yes";
const FULFILLMENT_SET_NAME = "Secondhand Checkout Delivery";

type ServiceZone = {
  id: string;
  name: string;
};

export default async function configureCheckoutFulfillment({
  container,
}: {
  container: MedusaContainer;
}) {
  if (process.env.CONFIRM_CHECKOUT_FULFILLMENT_CONFIGURATION !== CONFIRMATION) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "設定配送前請先備份資料庫，並設定 CONFIRM_CHECKOUT_FULFILLMENT_CONFIGURATION=yes。",
    );
  }

  const settings = {
    twd: parseShippingSetting(
      "CHECKOUT_SHIPPING_TWD",
      process.env.CHECKOUT_SHIPPING_TWD,
    ),
    cny: parseShippingSetting(
      "CHECKOUT_SHIPPING_CNY",
      process.env.CHECKOUT_SHIPPING_CNY,
    ),
    usd: parseShippingSetting(
      "CHECKOUT_SHIPPING_USD",
      process.env.CHECKOUT_SHIPPING_USD,
      { allowManualQuote: true },
    ),
  };
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const link = container.resolve(ContainerRegistrationKeys.LINK);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const fulfillmentService = container.resolve(
    ModuleRegistrationName.FULFILLMENT,
  );

  const [
    { data: fulfillmentSets },
    { data: stockLocations },
    { data: shippingProfiles },
    { data: shippingOptions },
  ] = await Promise.all([
    query.graph({
      entity: "fulfillment_set",
      fields: ["id", "name", "service_zones.id", "service_zones.name"],
      filters: { name: FULFILLMENT_SET_NAME },
    }),
    query.graph({
      entity: "stock_location",
      fields: ["id", "name"],
    }),
    query.graph({
      entity: "shipping_profile",
      fields: ["id", "name"],
    }),
    query.graph({
      entity: "shipping_option",
      fields: ["id", "name"],
    }),
  ]);

  const stockLocation = selectConfiguredRecord({
    records: stockLocations,
    configuredName:
      process.env.PRODUCT_UPLOAD_STOCK_LOCATION_NAME || "Local Clothing Stock",
    label: "庫存地點",
  });
  const shippingProfile = selectConfiguredRecord({
    records: shippingProfiles,
    configuredName: process.env.PRODUCT_UPLOAD_SHIPPING_PROFILE_NAME,
    label: "配送設定檔",
  });

  let fulfillmentSet = fulfillmentSets[0] as
    | { id: string; name: string; service_zones: ServiceZone[] }
    | undefined;

  if (!fulfillmentSet) {
    fulfillmentSet = (await fulfillmentService.createFulfillmentSets({
      name: FULFILLMENT_SET_NAME,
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
        {
          name: "國際配送",
          geo_zones: [{ country_code: "us", type: "country" }],
        },
      ],
    })) as unknown as {
      id: string;
      name: string;
      service_zones: ServiceZone[];
    };

    await link.create({
      [Modules.STOCK_LOCATION]: {
        stock_location_id: stockLocation.id,
      },
      [Modules.FULFILLMENT]: {
        fulfillment_set_id: fulfillmentSet.id,
      },
    });
  }

  const specifications = [
    {
      name: "台灣標準配送",
      zone: "台灣配送",
      currency: "twd",
      amount: settings.twd.kind === "fixed" ? settings.twd.amount : 0,
      manualQuote: false,
    },
    {
      name: "中國標準配送",
      zone: "中國配送",
      currency: "cny",
      amount: settings.cny.kind === "fixed" ? settings.cny.amount : 0,
      manualQuote: false,
    },
    {
      name:
        settings.usd.kind === "manual_quote"
          ? MANUAL_QUOTE_SHIPPING_OPTION_NAME
          : "國際標準配送",
      zone: "國際配送",
      currency: "usd",
      amount: settings.usd.kind === "fixed" ? settings.usd.amount : 0,
      manualQuote: settings.usd.kind === "manual_quote",
    },
  ];
  const existingNames = new Set(shippingOptions.map((option) => option.name));
  const missing = specifications.filter(
    (specification) => !existingNames.has(specification.name),
  );

  if (missing.length) {
    await createShippingOptionsWorkflow(container).run({
      input: missing.map((specification) => {
        const serviceZone = fulfillmentSet!.service_zones.find(
          (zone) => zone.name === specification.zone,
        );
        if (!serviceZone) {
          throw new MedusaError(
            MedusaError.Types.UNEXPECTED_STATE,
            `找不到配送區域：${specification.zone}。`,
          );
        }

        return {
          name: specification.name,
          price_type: "flat" as const,
          provider_id: "manual_manual",
          service_zone_id: serviceZone.id,
          shipping_profile_id: shippingProfile.id,
          type: {
            label: specification.name,
            description: specification.manualQuote
              ? "運費需透過 Telegram 與店主確認後另行報價。"
              : "實際出貨時間與追蹤碼會寫入訂單案件。",
            code: specification.manualQuote
              ? "secondhand-usd-manual-quote"
              : `secondhand-${specification.currency}`,
          },
          prices: [
            {
              currency_code: specification.currency,
              amount: specification.amount,
            },
          ],
          rules: [
            {
              attribute: "enabled_in_store",
              value: "true",
              operator: "eq" as const,
            },
            {
              attribute: "is_return",
              value: "false",
              operator: "eq" as const,
            },
          ],
        };
      }),
    });
  }

  logger.info(
    `結帳配送設定完成；新增 ${missing.length} 個配送選項，既有選項不覆寫。`,
  );
}
