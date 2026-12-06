import { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  createRegionsWorkflow,
  createTaxRegionsWorkflow,
  updateRegionsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows";

type RegionSnapshot = {
  id: string;
  name: string;
  currency_code: string;
  automatic_taxes: boolean;
  countries?: Array<{ iso_2: string }>;
  payment_providers?: Array<{ id: string }>;
};

type StoreSnapshot = {
  id: string;
};

type TaxRegionSnapshot = {
  id: string;
  country_code: string;
};

const REQUIRED_CONFIRMATION = "yes";
const TARGET_CURRENCIES = [
  {
    currency_code: "cny",
    is_default: false,
    is_tax_inclusive: true,
  },
  {
    currency_code: "twd",
    is_default: true,
    is_tax_inclusive: true,
  },
  {
    currency_code: "usd",
    is_default: false,
    is_tax_inclusive: false,
  },
];

const countryCodes = (region: RegionSnapshot) =>
  (region.countries || []).map((country) => country.iso_2.toLowerCase());

const hasCountry = (region: RegionSnapshot, countryCode: string) =>
  countryCodes(region).includes(countryCode);

const readRegions = async (
  query: MedusaContainer["cradle"]["query"],
): Promise<RegionSnapshot[]> => {
  const { data } = await query.graph({
    entity: "region",
    fields: [
      "id",
      "name",
      "currency_code",
      "automatic_taxes",
      "countries.iso_2",
      "payment_providers.id",
    ],
  });

  return data as RegionSnapshot[];
};

const createRegion = async (
  container: MedusaContainer,
  input: {
    name: string;
    currency_code: string;
    countries: string[];
    is_tax_inclusive: boolean;
  },
) => {
  const { result } = await createRegionsWorkflow(container).run({
    input: {
      regions: [
        {
          ...input,
          automatic_taxes: true,
        },
      ],
    },
  });

  return result[0];
};

export default async function configureSalesCurrencies({
  container,
}: {
  container: MedusaContainer;
}) {
  if (
    process.env.CONFIRM_SALES_CURRENCY_CONFIGURATION !== REQUIRED_CONFIRMATION
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Refusing to change sales currencies. Set CONFIRM_SALES_CURRENCY_CONFIGURATION=yes after taking a database backup.",
    );
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: availablePaymentProviders } = await query.graph({
    entity: "payment_provider",
    fields: ["id"],
  });
  const checkoutPaymentProviderIds = availablePaymentProviders
    .map((provider) => provider.id)
    .filter((id) =>
      ["pp_system_default", "pp_usdt-trc20_trc20"].includes(id),
    );
  const paymentProvidersFor = (region?: RegionSnapshot) => [
    ...new Set([
      ...(region?.payment_providers || []).map((provider) => provider.id),
      ...checkoutPaymentProviderIds,
    ]),
  ];

  const { data: storeData } = await query.graph({
    entity: "store",
    fields: ["id"],
  });
  const stores = storeData as StoreSnapshot[];
  if (stores.length !== 1) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Expected exactly one store before currency configuration, found ${stores.length}.`,
    );
  }

  let regions = await readRegions(query);
  let taiwanRegion = regions.find((region) => hasCountry(region, "tw"));
  let chinaRegion = regions.find((region) => hasCountry(region, "cn"));
  taiwanRegion ||= regions.find(
    (region) => region.currency_code.toLowerCase() === "twd",
  );
  chinaRegion ||= regions.find(
    (region) => region.currency_code.toLowerCase() === "cny",
  );
  let internationalRegion = regions.find(
    (region) =>
      !hasCountry(region, "tw") &&
      !hasCountry(region, "cn") &&
      hasCountry(region, "dk"),
  );

  internationalRegion ||= regions.find(
    (region) =>
      !hasCountry(region, "tw") &&
      !hasCountry(region, "cn") &&
      region.currency_code.toLowerCase() === "usd",
  );

  if (taiwanRegion) {
    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: taiwanRegion.id },
        update: {
          name: "台灣",
          currency_code: "twd",
          countries: ["tw"],
          automatic_taxes: true,
          is_tax_inclusive: true,
          payment_providers: paymentProvidersFor(taiwanRegion),
        },
      },
    });
  } else {
    taiwanRegion = await createRegion(container, {
      name: "台灣",
      currency_code: "twd",
      countries: ["tw"],
      is_tax_inclusive: true,
    });
  }

  if (chinaRegion) {
    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: chinaRegion.id },
        update: {
          name: "中國",
          currency_code: "cny",
          countries: ["cn"],
          automatic_taxes: true,
          is_tax_inclusive: true,
          payment_providers: paymentProvidersFor(chinaRegion),
        },
      },
    });
  } else {
    chinaRegion = await createRegion(container, {
      name: "中國",
      currency_code: "cny",
      countries: ["cn"],
      is_tax_inclusive: true,
    });
  }

  if (internationalRegion) {
    const retainedCountries = countryCodes(internationalRegion).filter(
      (countryCode) => countryCode !== "tw" && countryCode !== "cn",
    );
    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: internationalRegion.id },
        update: {
          name: "國際（USD）",
          currency_code: "usd",
          countries: [...new Set([...retainedCountries, "us"])],
          automatic_taxes: true,
          is_tax_inclusive: false,
          payment_providers: paymentProvidersFor(internationalRegion),
        },
      },
    });
  } else {
    internationalRegion = await createRegion(container, {
      name: "國際（USD）",
      currency_code: "usd",
      countries: ["us"],
      is_tax_inclusive: false,
    });
  }

  for (const region of [taiwanRegion, chinaRegion, internationalRegion]) {
    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: region.id },
        update: {
          payment_providers: paymentProvidersFor(
            regions.find((item) => item.id === region.id),
          ),
        },
      },
    });
  }

  const { data: taxRegionData } = await query.graph({
    entity: "tax_region",
    fields: ["id", "country_code"],
  });
  const existingTaxCountries = new Set(
    (taxRegionData as TaxRegionSnapshot[]).map((region) =>
      region.country_code.toLowerCase(),
    ),
  );
  const missingTaxCountries = ["tw", "cn", "us"].filter(
    (countryCode) => !existingTaxCountries.has(countryCode),
  );

  if (missingTaxCountries.length) {
    await createTaxRegionsWorkflow(container).run({
      input: missingTaxCountries.map((country_code) => ({
        country_code,
        provider_id: "tp_system",
      })),
    });
  }

  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: stores[0].id },
      update: {
        supported_currencies: TARGET_CURRENCIES,
        default_region_id: taiwanRegion.id,
      },
    },
  });

  regions = await readRegions(query);
  const verifiedTaiwan = regions.find((region) => hasCountry(region, "tw"));
  const verifiedChina = regions.find((region) => hasCountry(region, "cn"));
  const verifiedInternational = regions.find(
    (region) => region.id === internationalRegion.id,
  );

  if (
    verifiedTaiwan?.currency_code !== "twd" ||
    verifiedChina?.currency_code !== "cny" ||
    verifiedInternational?.currency_code !== "usd"
  ) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Sales currency configuration did not pass verification.",
    );
  }

  logger.info(
    `Configured sales currencies: TWD=${verifiedTaiwan.id}, CNY=${verifiedChina.id}, USD=${verifiedInternational.id}.`,
  );
  logger.info(
    "Product prices were not created or changed. Add each product price explicitly in the admin.",
  );
}
