import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { assertProductUploadSecret } from "../../../product-upload/auth";
import { decodeProductSubmission } from "../../../product-upload/protobuf";
import { validateProductSubmission } from "../../../product-upload/validation";

type RawBodyRequest = MedusaRequest & { rawBody?: Buffer | Uint8Array };

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  assertProductUploadSecret(req);

  const contentType = req.headers["content-type"] || "";
  if (!contentType.includes("application/x-protobuf")) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "商品驗證入口只接受 Protocol Buffers 二進位封包。",
    );
  }

  const rawBody = (req as RawBodyRequest).rawBody;
  if (!rawBody?.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "沒有收到商品封包。",
    );
  }

  let decoded;
  try {
    decoded = decodeProductSubmission(new Uint8Array(rawBody));
  } catch {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "商品封包無法解析。",
    );
  }

  const submission = validateProductSubmission(decoded);
  res.json({
    message: "商品封包與欄位驗證通過，沒有建立商品。",
    preview: {
      submissionId: submission.submissionId,
      title: submission.title,
      imageCount: submission.images.length,
      attributeCount: submission.attributes.length,
      currencyCode: submission.price.currencyCode,
    },
  });
}
