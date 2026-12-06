const encoder = new TextEncoder();

const concat = (parts) => {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
};

const encodeVarint = (input) => {
  let value = typeof input === "bigint" ? input : BigInt(Math.trunc(input));
  if (value < 0n) throw new Error("協定整數不可為負數。");
  const bytes = [];
  while (value > 0x7fn) {
    bytes.push(Number((value & 0x7fn) | 0x80n));
    value >>= 7n;
  }
  bytes.push(Number(value));
  return Uint8Array.from(bytes);
};

const tag = (fieldNumber, wireType) =>
  encodeVarint((fieldNumber << 3) | wireType);
const bytesField = (fieldNumber, value) =>
  concat([tag(fieldNumber, 2), encodeVarint(value.length), value]);
const stringField = (fieldNumber, value) =>
  value ? bytesField(fieldNumber, encoder.encode(value)) : new Uint8Array();
const integerField = (fieldNumber, value) =>
  value ? concat([tag(fieldNumber, 0), encodeVarint(value)]) : new Uint8Array();
const booleanField = (fieldNumber, value) =>
  value ? concat([tag(fieldNumber, 0), Uint8Array.of(1)]) : new Uint8Array();

const encodeImage = (image) =>
  concat([
    stringField(1, image.url),
    integerField(2, image.position),
    booleanField(3, image.cover),
  ]);

const encodeMoney = (money) =>
  concat([
    stringField(1, money.currencyCode),
    stringField(2, money.amount),
  ]);

const encodeAttribute = (attribute) =>
  concat([
    stringField(1, attribute.fieldId),
    stringField(2, attribute.value),
    ...attribute.values.map((value) => stringField(3, value)),
  ]);

export const encodeProductSubmission = (submission) =>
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
