import { loadEnv, defineConfig, MedusaError } from "@medusajs/framework/utils";

const nodeEnv = process.env.NODE_ENV || "development";

loadEnv(nodeEnv, process.cwd());

const databaseDriverOptions =
  process.env.DATABASE_SSL === "false"
    ? {
        connection: {
          ssl: false,
        },
      }
    : undefined;

if (nodeEnv === "production" && !process.env.REDIS_URL) {
  throw new MedusaError(
    MedusaError.Types.UNEXPECTED_STATE,
    "REDIS_URL is required when NODE_ENV=production",
  );
}

const infrastructureModules =
  nodeEnv === "production"
    ? [
        {
          resolve: "@medusajs/medusa/caching",
          options: {
            providers: [
              {
                resolve: "@medusajs/caching-redis",
                id: "caching-redis",
                is_default: true,
                options: {
                  redisUrl: process.env.REDIS_URL,
                },
              },
            ],
          },
        },
        {
          resolve: "@medusajs/medusa/event-bus-redis",
          options: {
            redisUrl: process.env.REDIS_URL,
            jobOptions: {
              removeOnComplete: { age: 3600, count: 1000 },
              removeOnFail: { age: 3600, count: 1000 },
            },
          },
        },
        {
          resolve: "@medusajs/medusa/workflow-engine-redis",
          options: {
            redis: {
              redisUrl: process.env.REDIS_URL,
            },
          },
        },
        {
          resolve: "@medusajs/medusa/locking",
          options: {
            providers: [
              {
                resolve: "@medusajs/medusa/locking-redis",
                id: "locking-redis",
                is_default: true,
                options: {
                  redisUrl: process.env.REDIS_URL,
                },
              },
            ],
          },
        },
      ]
    : [];

const trc20PaymentProviders =
  process.env.TRC20_USDT_WALLET_ADDRESS && process.env.USDT_RATES_JSON
    ? [
        {
          resolve: "./src/modules/trc20-payment",
          id: "trc20",
          options: {
            walletAddress: process.env.TRC20_USDT_WALLET_ADDRESS,
            contractAddress:
              process.env.TRC20_USDT_CONTRACT_ADDRESS ||
              "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t",
            tronGridBaseUrl:
              process.env.TRONGRID_BASE_URL || "https://api.trongrid.io",
            tronGridApiKey: process.env.TRONGRID_API_KEY,
            ratesJson: process.env.USDT_RATES_JSON,
            quoteMinutes: Number(process.env.USDT_QUOTE_MINUTES || "30"),
          },
        },
      ]
    : [];

const checkoutModules = [
  {
    resolve: "./src/modules/checkout-case",
  },
  {
    resolve: "@medusajs/medusa/payment",
    options: {
      providers: trc20PaymentProviders,
    },
  },
];

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    databaseDriverOptions,
    redisUrl: process.env.REDIS_URL,
    workerMode:
      (process.env.MEDUSA_WORKER_MODE as "shared" | "server" | "worker") ||
      "shared",
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    },
  },
  admin: {
    backendUrl: process.env.MEDUSA_BACKEND_URL,
    disable: process.env.DISABLE_MEDUSA_ADMIN === "true",
  },
  modules: [...infrastructureModules, ...checkoutModules],
});
