import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { assertProductUploadSecret } from "../../../product-upload/auth";
import { getProductUploadSchema } from "../../../product-upload/schema";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  assertProductUploadSecret(req);
  res.json({ schema: getProductUploadSchema() });
}
