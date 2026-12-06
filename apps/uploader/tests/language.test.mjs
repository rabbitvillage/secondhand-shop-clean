import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { translations } from "../public/translations.js";

const flattenStrings = (value) => {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(flattenStrings);
  return Object.values(value).flatMap(flattenStrings);
};

test("繁體與簡體介面使用相同的一組文字鍵", () => {
  assert.deepEqual(
    Object.keys(translations["zh-Hant"]).sort(),
    Object.keys(translations["zh-Hans"]).sort(),
  );
});

test("介面描述沒有未允許的英文句子", () => {
  const allowedTerms = /Protocol Buffers|JPG|PNG|WebP|MB|URL|\{[^}]+\}/gi;
  for (const value of flattenStrings(translations)) {
    const visibleText = value.replace(allowedTerms, "");
    assert.equal(
      /[A-Za-z]{3,}/.test(visibleText),
      false,
      `發現未允許的英文介面描述：${value}`,
    );
  }
});

test("初始頁面只提供中文可見文字", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const visibleText = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  assert.equal(/[A-Za-z]{3,}/.test(visibleText), false);
});
