import {
  decodeProductSubmission,
  encodeProductSubmission,
} from "../protobuf";
import { ProductSubmission } from "../types";

const submission: ProductSubmission = {
  contractVersion: 1,
  fieldSchemaVersion: 1,
  submissionId: "7d9af5a8-4a64-4ef5-ae5c-f0de625a40a9",
  locale: "zh-Hant",
  title: "煙灰羊毛短大衣",
  description: "繁體中文商品說明",
  images: [
    {
      url: "http://localhost:8100/uploads/example.jpg",
      position: 0,
      cover: true,
    },
  ],
  price: { currencyCode: "eur", amount: "62" },
  attributes: [
    { fieldId: "material", value: "羊毛混紡", values: [] },
    { fieldId: "size", value: "XL", values: [] },
  ],
  submittedAtMs: 1783692000000,
};

describe("商品上架 Protocol Buffers 封包", () => {
  it("可完整往返繁體中文與動態欄位", () => {
    const encoded = encodeProductSubmission(submission);
    const decoded = decodeProductSubmission(encoded);

    expect(decoded).toEqual(submission);
    expect(Buffer.from(encoded).toString("hex")).toBe(
      "080110011a2437643961663561382d346136342d346566352d616535632d66306465363235613430613922077a682d48616e742a15e78599e781b0e7be8ae6af9be79fade5a4a7e8a1a33218e7b981e9ab94e4b8ade69687e59586e59381e8aaaae6988e3a2d0a29687474703a2f2f6c6f63616c686f73743a383130302f75706c6f6164732f6578616d706c652e6a7067180142090a03657572120236324a180a086d6174657269616c120ce7be8ae6af9be6b7b7e7b4a14a0a0a0473697a651202584c5080f6cfe2f433",
    );
  });

  it("會略過未知欄位並保留既有資料", () => {
    const encoded = encodeProductSubmission(submission);
    const unknownField = Uint8Array.from([0x98, 0x06, 0x01]);
    const combined = new Uint8Array(encoded.length + unknownField.length);
    combined.set(encoded);
    combined.set(unknownField, encoded.length);

    expect(decodeProductSubmission(combined)).toEqual(submission);
  });
});
