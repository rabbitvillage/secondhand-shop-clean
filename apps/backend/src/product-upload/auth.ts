import { timingSafeEqual } from "node:crypto";
import { MedusaRequest } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";

const equalSecret = (actual: string, expected: string) => {
  const actualBuffer = Buffer.from(actual);
  const expectedBuffer = Buffer.from(expected);

  return (
    actualBuffer.length === expectedBuffer.length &&
    timingSafeEqual(actualBuffer, expectedBuffer)
  );
};

export const assertProductUploadSecret = (req: MedusaRequest) => {
  const expected = process.env.PRODUCT_UPLOAD_SHARED_SECRET;

  if (!expected) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "商品上架服務尚未設定共用密鑰。",
    );
  }

  const header = req.headers["x-product-upload-secret"];
  const actual = Array.isArray(header) ? header[0] : header;

  if (!actual || !equalSecret(actual, expected)) {
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "沒有商品上架服務的存取權限。",
    );
  }
};
