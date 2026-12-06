import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import ts from "typescript"

const sourcePath = new URL(
  "../src/modules/checkout/components/tw-address-assembler/taiwan-address-data.ts",
  import.meta.url
)
const source = readFileSync(sourcePath, "utf8")
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText
const localModule = { exports: {} }

new Function("module", "exports", compiled)(localModule, localModule.exports)

const data = localModule.exports

test("contains every Taiwan city and postal destination", () => {
  const specialPostalDestinations = new Set([
    "釣魚臺列嶼",
    "東沙群島",
    "南沙群島",
  ])
  const districts = data.TAIWAN_CITIES.flatMap((city) =>
    data.getTaiwanDistricts(city)
  )

  assert.equal(data.TAIWAN_CITIES.length, 22)
  assert.equal(districts.length, 371)
  assert.equal(
    districts.filter(
      (district) => !specialPostalDestinations.has(district.name)
    ).length,
    368
  )
})

test("six-municipality geographic zones cover every district once", () => {
  for (const city of data.SIX_MUNICIPALITIES) {
    const expected = data
      .getTaiwanDistricts(city)
      .map((district) => district.name)
      .sort()
    const actual = data.METRO_DISTRICT_ZONES[city]
      .flatMap((zone) => zone.districts)
      .sort()

    assert.deepEqual(actual, expected, `${city} zone coverage differs`)
    assert.equal(
      new Set(actual).size,
      actual.length,
      `${city} has duplicate zones`
    )
  }
})

test("parses a pasted Taiwan address without guessing missing fields", () => {
  assert.deepEqual(
    data.parseTaiwanAddress("106 台北市大安區忠孝東路四段 1 號 2 樓"),
    {
      city: "臺北市",
      district: "大安區",
      postalCode: "106",
      addressLine: "忠孝東路四段1號2樓",
    }
  )
  assert.equal(data.parseTaiwanAddress("忠孝東路四段 1 號"), null)
  assert.equal(data.parseTaiwanAddress("臺北市大安區"), null)
})

test("normalizes a permission-free hosting city hint", () => {
  assert.equal(data.resolveTaiwanCityHint("Taipei City"), "臺北市")
  assert.equal(data.resolveTaiwanCityHint("Hsinchu County"), "新竹縣")
  assert.equal(data.resolveTaiwanCityHint("Chiayi County"), "嘉義縣")
  assert.equal(
    data.resolveTaiwanCityHint("%E9%AB%98%E9%9B%84%E5%B8%82"),
    "高雄市"
  )
  assert.equal(data.resolveTaiwanCityHint("Singapore"), null)
})

test("prioritizes six municipalities without exposing the full city list", () => {
  assert.deepEqual(data.SIX_MUNICIPALITIES, [
    "臺北市",
    "新北市",
    "桃園市",
    "臺中市",
    "臺南市",
    "高雄市",
  ])

  const nonMunicipalities = data.TAIWAN_CITY_REGIONS.flatMap(
    (region) => region.cities
  )
  const expected = data.TAIWAN_CITIES.filter(
    (city) => !data.SIX_MUNICIPALITIES.includes(city)
  )

  assert.deepEqual([...nonMunicipalities].sort(), [...expected].sort())
  assert.equal(new Set(nonMunicipalities).size, nonMunicipalities.length)
  assert.ok(
    Math.max(
      ...data.TAIWAN_CITY_REGIONS.map((region) => region.cities.length)
    ) <= 5
  )
})
