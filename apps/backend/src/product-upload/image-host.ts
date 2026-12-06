import { randomUUID } from "node:crypto";
import { MedusaError } from "@medusajs/framework/utils";

export const PRODUCT_IMAGE_MAX_BYTES = 8 * 1024 * 1024;

type SupportedImage = {
  extension: "jpg" | "png" | "webp";
  mimeType: "image/jpeg" | "image/png" | "image/webp";
};

type LskyUploadPayload = {
  status?: boolean;
  message?: string;
  data?: {
    key?: string;
    name?: string;
    size?: number;
    mimetype?: string;
    extension?: string;
    links?: {
      url?: string;
      thumbnail_url?: string;
    };
  };
};

type UploadProductImageOptions = {
  image: Buffer;
  declaredType: string;
  fetchImplementation?: typeof fetch;
  environment?: NodeJS.ProcessEnv;
};

export type UploadedProductImage = {
  url: string;
  thumbnailUrl?: string;
  key?: string;
};

const invalidImage = (message: string): never => {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message);
};

const unavailableImageHost = (message: string): never => {
  throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, message);
};

export const detectProductImage = (
  image: Buffer,
  declaredType: string,
): SupportedImage => {
  if (!image.length) invalidImage("沒有收到商品圖片。");
  if (image.length > PRODUCT_IMAGE_MAX_BYTES) {
    invalidImage("每張商品圖片必須小於 8MB。");
  }

  const normalizedType = declaredType.split(";", 1)[0].trim().toLowerCase();

  if (
    normalizedType === "image/jpeg" &&
    image.length >= 3 &&
    image[0] === 0xff &&
    image[1] === 0xd8 &&
    image[2] === 0xff
  ) {
    return { extension: "jpg", mimeType: "image/jpeg" };
  }

  if (
    normalizedType === "image/png" &&
    image.length >= 8 &&
    image
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    return { extension: "png", mimeType: "image/png" };
  }

  if (
    normalizedType === "image/webp" &&
    image.length >= 12 &&
    image.subarray(0, 4).toString("ascii") === "RIFF" &&
    image.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { extension: "webp", mimeType: "image/webp" };
  }

  return invalidImage("只接受內容正確的 JPG、PNG 或 WebP 商品圖片。");
};

const getLskyConfiguration = (environment: NodeJS.ProcessEnv) => {
  const baseUrlValue = environment.LSKY_BASE_URL?.trim().replace(/\/+$/, "");
  const token = environment.LSKY_API_TOKEN?.trim();

  if (!baseUrlValue || !token) {
    return unavailableImageHost("商品圖床尚未完成安全設定。");
  }

  const baseUrl = (() => {
    try {
      return new URL(baseUrlValue);
    } catch {
      return unavailableImageHost("商品圖床網址設定不正確。");
    }
  })();

  const isLocalHost =
    baseUrl.hostname === "localhost" || baseUrl.hostname === "127.0.0.1";
  if (baseUrl.protocol !== "https:" && !(isLocalHost && baseUrl.protocol === "http:")) {
    return unavailableImageHost("商品圖床必須使用 HTTPS 加密連線。");
  }

  return {
    baseUrl,
    token,
    strategyId: environment.LSKY_STRATEGY_ID?.trim(),
    allowedHostname:
      environment.LSKY_PUBLIC_HOSTNAME?.trim().toLowerCase() ||
      baseUrl.hostname.toLowerCase(),
  };
};

const parseLskyPayload = async (response: Response): Promise<LskyUploadPayload> => {
  try {
    return (await response.json()) as LskyUploadPayload;
  } catch {
    return unavailableImageHost("商品圖床回傳了無法辨識的結果。");
  }
};

const validateReturnedUrl = (
  value: string | undefined,
  allowedHostname: string,
  label: string,
) => {
  if (!value) {
    if (label === "商品圖片") unavailableImageHost("商品圖床沒有回傳圖片網址。");
    return undefined;
  }

  const url = (() => {
    try {
      return new URL(value);
    } catch {
      return unavailableImageHost(`商品圖床回傳的${label}網址不正確。`);
    }
  })();

  if (
    url.protocol !== "https:" ||
    url.hostname.toLowerCase() !== allowedHostname
  ) {
    return unavailableImageHost(`商品圖床回傳了未授權的${label}網址。`);
  }

  return url.toString();
};

export const uploadProductImageToLsky = async ({
  image,
  declaredType,
  fetchImplementation = globalThis.fetch,
  environment = process.env,
}: UploadProductImageOptions): Promise<UploadedProductImage> => {
  const detected = detectProductImage(image, declaredType);
  const configuration = getLskyConfiguration(environment);
  const form = new FormData();
  const filename = `product-${randomUUID()}.${detected.extension}`;

  form.append(
    "file",
    new Blob([new Uint8Array(image)], { type: detected.mimeType }),
    filename,
  );
  if (configuration.strategyId) {
    form.append("strategy_id", configuration.strategyId);
  }

  const response = await fetchImplementation(
    new URL("/api/v1/upload", configuration.baseUrl),
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${configuration.token}`,
      },
      body: form,
      signal: AbortSignal.timeout(30_000),
    },
  ).catch(() => unavailableImageHost("目前無法連線至商品圖床。"));

  const payload = await parseLskyPayload(response);
  if (!response.ok || payload.status !== true) {
    return unavailableImageHost("商品圖床拒絕了這次圖片上傳。");
  }

  const url = validateReturnedUrl(
    payload.data?.links?.url,
    configuration.allowedHostname,
    "商品圖片",
  )!;
  const thumbnailUrl = validateReturnedUrl(
    payload.data?.links?.thumbnail_url,
    configuration.allowedHostname,
    "縮圖",
  );

  return {
    url,
    thumbnailUrl,
    key: payload.data?.key,
  };
};
