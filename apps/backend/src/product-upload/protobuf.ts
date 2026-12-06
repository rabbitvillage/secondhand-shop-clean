import {
  ProductSubmission,
  ProductUploadAttribute,
  ProductUploadImage,
  ProductUploadMoney,
} from "./types";
import { MedusaError } from "@medusajs/framework/utils";

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

const protocolError = (message: string): never => {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message);
};

const concat = (parts: Uint8Array[]) => {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;

  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }

  return result;
};

const encodeVarint = (input: number | bigint) => {
  let value = typeof input === "bigint" ? input : BigInt(Math.trunc(input));

  if (value < 0n) {
    protocolError("協定整數不可為負數。");
  }

  const bytes: number[] = [];
  while (value > 0x7fn) {
    bytes.push(Number((value & 0x7fn) | 0x80n));
    value >>= 7n;
  }
  bytes.push(Number(value));

  return Uint8Array.from(bytes);
};

const tag = (fieldNumber: number, wireType: number) =>
  encodeVarint((fieldNumber << 3) | wireType);

const bytesField = (fieldNumber: number, value: Uint8Array) =>
  concat([tag(fieldNumber, 2), encodeVarint(value.length), value]);

const stringField = (fieldNumber: number, value: string) =>
  value ? bytesField(fieldNumber, encoder.encode(value)) : new Uint8Array();

const integerField = (fieldNumber: number, value: number | bigint) =>
  value ? concat([tag(fieldNumber, 0), encodeVarint(value)]) : new Uint8Array();

const booleanField = (fieldNumber: number, value: boolean) =>
  value ? concat([tag(fieldNumber, 0), Uint8Array.of(1)]) : new Uint8Array();

const encodeImage = (image: ProductUploadImage) =>
  concat([
    stringField(1, image.url),
    integerField(2, image.position),
    booleanField(3, image.cover),
  ]);

const encodeMoney = (money: ProductUploadMoney) =>
  concat([
    stringField(1, money.currencyCode),
    stringField(2, money.amount),
  ]);

const encodeAttribute = (attribute: ProductUploadAttribute) =>
  concat([
    stringField(1, attribute.fieldId),
    stringField(2, attribute.value),
    ...attribute.values.map((value) => stringField(3, value)),
  ]);

export const encodeProductSubmission = (submission: ProductSubmission) =>
  concat([
    integerField(1, submission.contractVersion),
    integerField(2, submission.fieldSchemaVersion),
    stringField(3, submission.submissionId),
    stringField(4, submission.locale),
    stringField(5, submission.title),
    stringField(6, submission.description),
    ...submission.images.map((image) => bytesField(7, encodeImage(image))),
    bytesField(8, encodeMoney(submission.price)),
    ...submission.attributes.map((attribute) =>
      bytesField(9, encodeAttribute(attribute)),
    ),
    integerField(10, BigInt(submission.submittedAtMs)),
  ]);

class Reader {
  private offset = 0;

  constructor(private readonly input: Uint8Array) {}

  get done() {
    return this.offset >= this.input.length;
  }

  readVarint() {
    let result = 0n;
    let shift = 0n;

    for (let index = 0; index < 10; index += 1) {
      if (this.offset >= this.input.length) {
        protocolError("協定封包提早結束。");
      }

      const byte = this.input[this.offset];
      this.offset += 1;
      result |= BigInt(byte & 0x7f) << shift;

      if ((byte & 0x80) === 0) {
        return result;
      }

      shift += 7n;
    }

    return protocolError("協定整數長度不正確。");
  }

  readUint32() {
    const value = this.readVarint();
    if (value > 0xffffffffn) {
      protocolError("協定整數超出範圍。");
    }
    return Number(value);
  }

  readNumber() {
    const value = this.readVarint();
    if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
      protocolError("協定整數超出安全範圍。");
    }
    return Number(value);
  }

  readBytes() {
    const length = this.readUint32();
    const end = this.offset + length;

    if (end > this.input.length) {
      protocolError("協定欄位長度不正確。");
    }

    const value = this.input.subarray(this.offset, end);
    this.offset = end;
    return value;
  }

  readString() {
    return decoder.decode(this.readBytes());
  }

  skip(wireType: number) {
    if (wireType === 0) {
      this.readVarint();
      return;
    }

    if (wireType === 1) {
      this.advance(8);
      return;
    }

    if (wireType === 2) {
      this.advance(this.readUint32());
      return;
    }

    if (wireType === 5) {
      this.advance(4);
      return;
    }

    protocolError("協定封包含有不支援的欄位型態。");
  }

  private advance(length: number) {
    const end = this.offset + length;
    if (end > this.input.length) {
      protocolError("協定封包提早結束。");
    }
    this.offset = end;
  }
}

const decodeImage = (input: Uint8Array): ProductUploadImage => {
  const reader = new Reader(input);
  const image: ProductUploadImage = { url: "", position: 0, cover: false };

  while (!reader.done) {
    const fieldTag = reader.readUint32();
    const fieldNumber = fieldTag >>> 3;
    const wireType = fieldTag & 7;

    if (fieldNumber === 1 && wireType === 2) image.url = reader.readString();
    else if (fieldNumber === 2 && wireType === 0)
      image.position = reader.readUint32();
    else if (fieldNumber === 3 && wireType === 0)
      image.cover = reader.readUint32() !== 0;
    else reader.skip(wireType);
  }

  return image;
};

const decodeMoney = (input: Uint8Array): ProductUploadMoney => {
  const reader = new Reader(input);
  const money: ProductUploadMoney = { currencyCode: "", amount: "" };

  while (!reader.done) {
    const fieldTag = reader.readUint32();
    const fieldNumber = fieldTag >>> 3;
    const wireType = fieldTag & 7;

    if (fieldNumber === 1 && wireType === 2)
      money.currencyCode = reader.readString();
    else if (fieldNumber === 2 && wireType === 2)
      money.amount = reader.readString();
    else reader.skip(wireType);
  }

  return money;
};

const decodeAttribute = (input: Uint8Array): ProductUploadAttribute => {
  const reader = new Reader(input);
  const attribute: ProductUploadAttribute = {
    fieldId: "",
    value: "",
    values: [],
  };

  while (!reader.done) {
    const fieldTag = reader.readUint32();
    const fieldNumber = fieldTag >>> 3;
    const wireType = fieldTag & 7;

    if (fieldNumber === 1 && wireType === 2)
      attribute.fieldId = reader.readString();
    else if (fieldNumber === 2 && wireType === 2)
      attribute.value = reader.readString();
    else if (fieldNumber === 3 && wireType === 2)
      attribute.values.push(reader.readString());
    else reader.skip(wireType);
  }

  return attribute;
};

export const decodeProductSubmission = (input: Uint8Array): ProductSubmission => {
  const reader = new Reader(input);
  const submission: ProductSubmission = {
    contractVersion: 0,
    fieldSchemaVersion: 0,
    submissionId: "",
    locale: "zh-Hant",
    title: "",
    description: "",
    images: [],
    price: { currencyCode: "", amount: "" },
    attributes: [],
    submittedAtMs: 0,
  };

  while (!reader.done) {
    const fieldTag = reader.readUint32();
    const fieldNumber = fieldTag >>> 3;
    const wireType = fieldTag & 7;

    if (fieldNumber === 1 && wireType === 0)
      submission.contractVersion = reader.readUint32();
    else if (fieldNumber === 2 && wireType === 0)
      submission.fieldSchemaVersion = reader.readUint32();
    else if (fieldNumber === 3 && wireType === 2)
      submission.submissionId = reader.readString();
    else if (fieldNumber === 4 && wireType === 2) {
      const locale = reader.readString();
      submission.locale = locale as ProductSubmission["locale"];
    } else if (fieldNumber === 5 && wireType === 2)
      submission.title = reader.readString();
    else if (fieldNumber === 6 && wireType === 2)
      submission.description = reader.readString();
    else if (fieldNumber === 7 && wireType === 2)
      submission.images.push(decodeImage(reader.readBytes()));
    else if (fieldNumber === 8 && wireType === 2)
      submission.price = decodeMoney(reader.readBytes());
    else if (fieldNumber === 9 && wireType === 2)
      submission.attributes.push(decodeAttribute(reader.readBytes()));
    else if (fieldNumber === 10 && wireType === 0)
      submission.submittedAtMs = reader.readNumber();
    else reader.skip(wireType);
  }

  return submission;
};
