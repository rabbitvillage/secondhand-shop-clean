import {
  authenticate,
  defineMiddlewares,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { PRODUCT_IMAGE_MAX_BYTES } from "../product-upload/image-host";

type RawBodyRequest = MedusaRequest & { rawBody?: Buffer };

const createRawBodyReader =
  (maximumBytes: number, tooLargeMessage: string) =>
  async (
    req: MedusaRequest,
    _res: MedusaResponse,
    next: MedusaNextFunction,
  ) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    for await (const chunk of req) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buffer.length;
      if (totalBytes > maximumBytes) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, tooLargeMessage);
      }
      chunks.push(buffer);
    }

    (req as RawBodyRequest).rawBody = Buffer.concat(chunks);
    next();
  };

const readProtobufBody = createRawBodyReader(
  1024 * 1024,
  "商品封包不可超過 1MB。",
);
const readProductImageBody = createRawBodyReader(
  PRODUCT_IMAGE_MAX_BYTES,
  "每張商品圖片必須小於 8MB。",
);

export default defineMiddlewares({
  routes: [
    {
      matcher: "/store/checkout-cases*",
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/product-upload/images",
      method: ["POST"],
      middlewares: [readProductImageBody],
    },
    {
      matcher: "/admin/featured-hero/products/:id/image",
      method: ["POST"],
      middlewares: [readProductImageBody],
    },
    {
      matcher: "/product-upload/submit",
      method: ["POST"],
      middlewares: [readProtobufBody],
    },
    {
      matcher: "/product-upload/validate",
      method: ["POST"],
      middlewares: [readProtobufBody],
    },
  ],
});
