/**
 * Taiwan 3-digit postcode data adapted from use-tw-zipcode 2.1.2 (MIT).
 * Source: https://github.com/imgarylai/use-tw-zipcode
 * Place names are normalized to the official `臺` spelling and two known
 * township spellings are corrected for display and address matching.
 */

const RAW_TAIWAN_ADDRESS_DATA = {
  臺北市:
    "中正區:100|大同區:103|中山區:104|松山區:105|大安區:106|萬華區:108|信義區:110|士林區:111|北投區:112|內湖區:114|南港區:115|文山區:116",
  基隆市:
    "仁愛區:200|信義區:201|中正區:202|中山區:203|安樂區:204|暖暖區:205|七堵區:206",
  新北市:
    "萬里區:207|金山區:208|板橋區:220|汐止區:221|深坑區:222|石碇區:223|瑞芳區:224|平溪區:226|雙溪區:227|貢寮區:228|新店區:231|坪林區:232|烏來區:233|永和區:234|中和區:235|土城區:236|三峽區:237|樹林區:238|鶯歌區:239|三重區:241|新莊區:242|泰山區:243|林口區:244|蘆洲區:247|五股區:248|八里區:249|淡水區:251|三芝區:252|石門區:253",
  宜蘭縣:
    "宜蘭市:260|頭城鎮:261|礁溪鄉:262|壯圍鄉:263|員山鄉:264|羅東鎮:265|三星鄉:266|大同鄉:267|五結鄉:268|冬山鄉:269|蘇澳鎮:270|南澳鄉:272|釣魚臺列嶼:290",
  新竹市: "東區:300|北區:300|香山區:300",
  新竹縣:
    "竹北市:302|湖口鄉:303|新豐鄉:304|新埔鎮:305|關西鎮:306|芎林鄉:307|寶山鄉:308|竹東鎮:310|五峰鄉:311|橫山鄉:312|尖石鄉:313|北埔鄉:314|峨眉鄉:315",
  桃園市:
    "中壢區:320|平鎮區:324|龍潭區:325|楊梅區:326|新屋區:327|觀音區:328|桃園區:330|龜山區:333|八德區:334|大溪區:335|復興區:336|大園區:337|蘆竹區:338",
  苗栗縣:
    "竹南鎮:350|頭份市:351|三灣鄉:352|南庄鄉:353|獅潭鄉:354|後龍鎮:356|通霄鎮:357|苑裡鎮:358|苗栗市:360|造橋鄉:361|頭屋鄉:362|公館鄉:363|大湖鄉:364|泰安鄉:365|銅鑼鄉:366|三義鄉:367|西湖鄉:368|卓蘭鎮:369",
  臺中市:
    "中區:400|東區:401|南區:402|西區:403|北區:404|北屯區:406|西屯區:407|南屯區:408|太平區:411|大里區:412|霧峰區:413|烏日區:414|豐原區:420|后里區:421|石岡區:422|東勢區:423|和平區:424|新社區:426|潭子區:427|大雅區:428|神岡區:429|大肚區:432|沙鹿區:433|龍井區:434|梧棲區:435|清水區:436|大甲區:437|外埔區:438|大安區:439",
  彰化縣:
    "彰化市:500|芬園鄉:502|花壇鄉:503|秀水鄉:504|鹿港鎮:505|福興鄉:506|線西鄉:507|和美鎮:508|伸港鄉:509|員林市:510|社頭鄉:511|永靖鄉:512|埔心鄉:513|溪湖鎮:514|大村鄉:515|埔鹽鄉:516|田中鎮:520|北斗鎮:521|田尾鄉:522|埤頭鄉:523|溪州鄉:524|竹塘鄉:525|二林鎮:526|大城鄉:527|芳苑鄉:528|二水鄉:530",
  南投縣:
    "南投市:540|中寮鄉:541|草屯鎮:542|國姓鄉:544|埔里鎮:545|仁愛鄉:546|名間鄉:551|集集鎮:552|水里鄉:553|魚池鄉:555|信義鄉:556|竹山鎮:557|鹿谷鄉:558",
  嘉義市: "東區:600|西區:600",
  嘉義縣:
    "番路鄉:602|梅山鄉:603|竹崎鄉:604|阿里山鄉:605|中埔鄉:606|大埔鄉:607|水上鄉:608|鹿草鄉:611|太保市:612|朴子市:613|東石鄉:614|六腳鄉:615|新港鄉:616|民雄鄉:621|大林鎮:622|溪口鄉:623|義竹鄉:624|布袋鎮:625",
  雲林縣:
    "斗南鎮:630|大埤鄉:631|虎尾鎮:632|土庫鎮:633|褒忠鄉:634|東勢鄉:635|臺西鄉:636|崙背鄉:637|麥寮鄉:638|斗六市:640|林內鄉:643|古坑鄉:646|莿桐鄉:647|西螺鎮:648|二崙鄉:649|北港鎮:651|水林鄉:652|口湖鄉:653|四湖鄉:654|元長鄉:655",
  臺南市:
    "中西區:700|東區:701|南區:702|北區:704|安平區:708|安南區:709|永康區:710|歸仁區:711|新化區:712|左鎮區:713|玉井區:714|楠西區:715|南化區:716|仁德區:717|關廟區:718|龍崎區:719|官田區:720|麻豆區:721|佳里區:722|西港區:723|七股區:724|將軍區:725|學甲區:726|北門區:727|新營區:730|後壁區:731|白河區:732|東山區:733|六甲區:734|下營區:735|柳營區:736|鹽水區:737|善化區:741|大內區:742|山上區:743|新市區:744|安定區:745",
  高雄市:
    "新興區:800|前金區:801|苓雅區:802|鹽埕區:803|鼓山區:804|旗津區:805|前鎮區:806|三民區:807|楠梓區:811|小港區:812|左營區:813|仁武區:814|大社區:815|東沙群島:817|南沙群島:819|岡山區:820|路竹區:821|阿蓮區:822|田寮區:823|燕巢區:824|橋頭區:825|梓官區:826|彌陀區:827|永安區:828|湖內區:829|鳳山區:830|大寮區:831|林園區:832|鳥松區:833|大樹區:840|旗山區:842|美濃區:843|六龜區:844|內門區:845|杉林區:846|甲仙區:847|桃源區:848|那瑪夏區:849|茂林區:851|茄萣區:852",
  屏東縣:
    "屏東市:900|三地門鄉:901|霧臺鄉:902|瑪家鄉:903|九如鄉:904|里港鄉:905|高樹鄉:906|鹽埔鄉:907|長治鄉:908|麟洛鄉:909|竹田鄉:911|內埔鄉:912|萬丹鄉:913|潮州鎮:920|泰武鄉:921|來義鄉:922|萬巒鄉:923|崁頂鄉:924|新埤鄉:925|南州鄉:926|林邊鄉:927|東港鎮:928|琉球鄉:929|佳冬鄉:931|新園鄉:932|枋寮鄉:940|枋山鄉:941|春日鄉:942|獅子鄉:943|車城鄉:944|牡丹鄉:945|恆春鎮:946|滿州鄉:947",
  臺東縣:
    "臺東市:950|綠島鄉:951|蘭嶼鄉:952|延平鄉:953|卑南鄉:954|鹿野鄉:955|關山鎮:956|海端鄉:957|池上鄉:958|東河鄉:959|成功鎮:961|長濱鄉:962|太麻里鄉:963|金峰鄉:964|大武鄉:965|達仁鄉:966",
  花蓮縣:
    "花蓮市:970|新城鄉:971|秀林鄉:972|吉安鄉:973|壽豐鄉:974|鳳林鎮:975|光復鄉:976|豐濱鄉:977|瑞穗鄉:978|萬榮鄉:979|玉里鎮:981|卓溪鄉:982|富里鄉:983",
  澎湖縣: "馬公市:880|西嶼鄉:881|望安鄉:882|七美鄉:883|白沙鄉:884|湖西鄉:885",
  金門縣: "金沙鎮:890|金湖鎮:891|金寧鄉:892|金城鎮:893|烈嶼鄉:894|烏坵鄉:896",
  連江縣: "南竿鄉:209|北竿鄉:210|莒光鄉:211|東引鄉:212",
} as const

export type TaiwanCity = keyof typeof RAW_TAIWAN_ADDRESS_DATA

export type TaiwanDistrict = {
  name: string
  postalCode: string
}

const parseDistricts = (value: string): TaiwanDistrict[] =>
  value.split("|").map((entry) => {
    const [name, postalCode] = entry.split(":")

    return { name, postalCode }
  })

export const TAIWAN_ADDRESS_DATA = Object.fromEntries(
  Object.entries(RAW_TAIWAN_ADDRESS_DATA).map(([city, value]) => [
    city,
    parseDistricts(value),
  ])
) as Record<TaiwanCity, TaiwanDistrict[]>

export const TAIWAN_CITIES = Object.keys(
  RAW_TAIWAN_ADDRESS_DATA
) as TaiwanCity[]

export const SIX_MUNICIPALITIES = [
  "臺北市",
  "新北市",
  "桃園市",
  "臺中市",
  "臺南市",
  "高雄市",
] as const satisfies readonly TaiwanCity[]

const TAIWAN_CITY_HINT_ALIASES: Record<string, TaiwanCity> = {
  taipei: "臺北市",
  "taipei city": "臺北市",
  "new taipei": "新北市",
  "new taipei city": "新北市",
  taoyuan: "桃園市",
  "taoyuan city": "桃園市",
  taichung: "臺中市",
  "taichung city": "臺中市",
  tainan: "臺南市",
  "tainan city": "臺南市",
  kaohsiung: "高雄市",
  "kaohsiung city": "高雄市",
  keelung: "基隆市",
  "keelung city": "基隆市",
  hsinchu: "新竹市",
  "hsinchu city": "新竹市",
  "hsinchu county": "新竹縣",
  miaoli: "苗栗縣",
  "miaoli county": "苗栗縣",
  changhua: "彰化縣",
  "changhua county": "彰化縣",
  nantou: "南投縣",
  "nantou county": "南投縣",
  yunlin: "雲林縣",
  "yunlin county": "雲林縣",
  chiayi: "嘉義市",
  "chiayi city": "嘉義市",
  "chiayi county": "嘉義縣",
  pingtung: "屏東縣",
  "pingtung county": "屏東縣",
  taitung: "臺東縣",
  "taitung county": "臺東縣",
  hualien: "花蓮縣",
  "hualien county": "花蓮縣",
  yilan: "宜蘭縣",
  "yilan county": "宜蘭縣",
  penghu: "澎湖縣",
  "penghu county": "澎湖縣",
  kinmen: "金門縣",
  "kinmen county": "金門縣",
  lienchiang: "連江縣",
  "lienchiang county": "連江縣",
}

export type TaiwanCityRegion = {
  id: "north" | "central" | "south" | "east-islands"
  label: string
  description: string
  cities: TaiwanCity[]
}

export const TAIWAN_CITY_REGIONS: TaiwanCityRegion[] = [
  {
    id: "north",
    label: "北部",
    description: "基隆、宜蘭、新竹",
    cities: ["基隆市", "宜蘭縣", "新竹市", "新竹縣"],
  },
  {
    id: "central",
    label: "中部",
    description: "苗栗、彰化、南投、雲林",
    cities: ["苗栗縣", "彰化縣", "南投縣", "雲林縣"],
  },
  {
    id: "south",
    label: "南部",
    description: "嘉義、屏東",
    cities: ["嘉義市", "嘉義縣", "屏東縣"],
  },
  {
    id: "east-islands",
    label: "東部與離島",
    description: "花蓮、臺東、澎湖、金門、連江",
    cities: ["花蓮縣", "臺東縣", "澎湖縣", "金門縣", "連江縣"],
  },
]

export type TaiwanDistrictZone = {
  id: string
  label: string
  districts: string[]
}

export const METRO_DISTRICT_ZONES: Partial<
  Record<TaiwanCity, TaiwanDistrictZone[]>
> = {
  臺北市: [
    { id: "north", label: "北側", districts: ["士林區", "北投區"] },
    {
      id: "east",
      label: "東側",
      districts: ["松山區", "信義區", "內湖區", "南港區"],
    },
    {
      id: "west",
      label: "西側",
      districts: ["中正區", "大同區", "中山區", "萬華區"],
    },
    { id: "south", label: "南側", districts: ["大安區", "文山區"] },
  ],
  新北市: [
    {
      id: "north-coast",
      label: "北海岸",
      districts: ["萬里區", "金山區", "三芝區", "石門區", "淡水區", "八里區"],
    },
    {
      id: "northeast",
      label: "東北角",
      districts: ["瑞芳區", "平溪區", "雙溪區", "貢寮區"],
    },
    {
      id: "southeast",
      label: "東南與山區",
      districts: ["汐止區", "深坑區", "石碇區", "新店區", "坪林區", "烏來區"],
    },
    {
      id: "southwest",
      label: "西南側",
      districts: ["板橋區", "土城區", "樹林區", "三峽區", "鶯歌區"],
    },
    { id: "shuanghe", label: "雙和", districts: ["中和區", "永和區"] },
    {
      id: "northwest",
      label: "西北側",
      districts: ["三重區", "新莊區", "泰山區", "林口區", "蘆洲區", "五股區"],
    },
  ],
  桃園市: [
    {
      id: "north",
      label: "北側",
      districts: ["桃園區", "龜山區", "蘆竹區", "大園區"],
    },
    { id: "central", label: "中壢、平鎮", districts: ["中壢區", "平鎮區"] },
    { id: "west", label: "西側", districts: ["楊梅區", "新屋區", "觀音區"] },
    { id: "south", label: "南側", districts: ["八德區", "大溪區", "龍潭區"] },
    { id: "mountain", label: "山區", districts: ["復興區"] },
  ],
  臺中市: [
    {
      id: "center",
      label: "市中心",
      districts: ["中區", "東區", "南區", "西區", "北區"],
    },
    { id: "tun", label: "屯區", districts: ["北屯區", "西屯區", "南屯區"] },
    {
      id: "south",
      label: "南側",
      districts: ["太平區", "大里區", "霧峰區", "烏日區"],
    },
    {
      id: "mountain-line",
      label: "山線",
      districts: [
        "豐原區",
        "后里區",
        "石岡區",
        "東勢區",
        "新社區",
        "潭子區",
        "大雅區",
        "神岡區",
      ],
    },
    {
      id: "coast-line",
      label: "海線",
      districts: [
        "大肚區",
        "沙鹿區",
        "龍井區",
        "梧棲區",
        "清水區",
        "大甲區",
        "外埔區",
        "大安區",
      ],
    },
    { id: "mountain", label: "山區", districts: ["和平區"] },
  ],
  臺南市: [
    {
      id: "center-coast",
      label: "市中心與海側",
      districts: ["中西區", "東區", "南區", "北區", "安平區", "安南區"],
    },
    {
      id: "south",
      label: "永康與南關",
      districts: ["永康區", "歸仁區", "仁德區", "關廟區", "龍崎區"],
    },
    {
      id: "mountain",
      label: "新化與山區",
      districts: ["新化區", "左鎮區", "玉井區", "楠西區", "南化區"],
    },
    {
      id: "xinying",
      label: "大新營",
      districts: ["新營區", "後壁區", "白河區", "東山區", "柳營區", "鹽水區"],
    },
    {
      id: "zengwen-beimen",
      label: "曾文與北門",
      districts: [
        "官田區",
        "麻豆區",
        "佳里區",
        "西港區",
        "七股區",
        "將軍區",
        "學甲區",
        "北門區",
      ],
    },
    {
      id: "shanhua-xinshi",
      label: "善化與新市",
      districts: [
        "六甲區",
        "下營區",
        "善化區",
        "大內區",
        "山上區",
        "新市區",
        "安定區",
      ],
    },
  ],
  高雄市: [
    {
      id: "center",
      label: "市中心",
      districts: ["新興區", "前金區", "苓雅區", "鹽埕區", "鼓山區", "三民區"],
    },
    {
      id: "south",
      label: "南側",
      districts: ["旗津區", "前鎮區", "小港區", "林園區"],
    },
    {
      id: "north",
      label: "北側",
      districts: ["楠梓區", "左營區", "仁武區", "大社區"],
    },
    {
      id: "gangshan",
      label: "岡山北側",
      districts: ["岡山區", "路竹區", "阿蓮區", "田寮區", "燕巢區", "橋頭區"],
    },
    {
      id: "coast",
      label: "西部沿海",
      districts: ["梓官區", "彌陀區", "永安區", "湖內區", "茄萣區"],
    },
    {
      id: "east",
      label: "鳳山東側",
      districts: ["鳳山區", "大寮區", "鳥松區", "大樹區"],
    },
    {
      id: "mountain",
      label: "旗美山區",
      districts: [
        "旗山區",
        "美濃區",
        "六龜區",
        "內門區",
        "杉林區",
        "甲仙區",
        "桃源區",
        "那瑪夏區",
        "茂林區",
      ],
    },
    { id: "islands", label: "離島", districts: ["東沙群島", "南沙群島"] },
  ],
}

export const normalizeTaiwanText = (value: string) =>
  value.replace(/台/g, "臺").replace(/\s+/g, "").trim()

export const isTaiwanCity = (value: string): value is TaiwanCity =>
  TAIWAN_CITIES.includes(normalizeTaiwanText(value) as TaiwanCity)

export const resolveTaiwanCityHint = (
  rawValue: string | null | undefined
): TaiwanCity | null => {
  if (!rawValue) {
    return null
  }

  let decoded = rawValue

  try {
    decoded = decodeURIComponent(rawValue)
  } catch {
    // Keep the original header when it is not URI encoded.
  }

  const normalizedChinese = normalizeTaiwanText(decoded)

  if (isTaiwanCity(normalizedChinese)) {
    return normalizedChinese
  }

  const normalizedEnglish = decoded
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim()

  const exactMatch = TAIWAN_CITY_HINT_ALIASES[normalizedEnglish]

  if (exactMatch) {
    return exactMatch
  }

  const withoutAreaType = normalizedEnglish
    .replace(/\b(city|county|district)\b/g, "")
    .replace(/\s+/g, " ")
    .trim()

  return TAIWAN_CITY_HINT_ALIASES[withoutAreaType] ?? null
}

export const getTaiwanDistricts = (city: TaiwanCity) =>
  TAIWAN_ADDRESS_DATA[city]

export const getTaiwanPostalCode = (city: TaiwanCity, district: string) =>
  TAIWAN_ADDRESS_DATA[city].find((item) => item.name === district)
    ?.postalCode ?? ""

export type ParsedTaiwanAddress = {
  city: TaiwanCity
  district: string
  postalCode: string
  addressLine: string
}

export const parseTaiwanAddress = (
  input: string
): ParsedTaiwanAddress | null => {
  const normalized = normalizeTaiwanText(input)
    .replace(/^(?:中華民國)?臺灣/, "")
    .replace(/^\d{3}(?:\d{2,3})?/, "")

  const city = TAIWAN_CITIES.find((candidate) => normalized.includes(candidate))

  if (!city) {
    return null
  }

  const districts = TAIWAN_ADDRESS_DATA[city]
  const district = districts.find((candidate) =>
    normalized.includes(candidate.name)
  )

  if (!district) {
    return null
  }

  const districtEnd = normalized.indexOf(district.name) + district.name.length
  const addressLine = normalized.slice(districtEnd)

  if (!addressLine) {
    return null
  }

  return {
    city,
    district: district.name,
    postalCode: district.postalCode,
    addressLine,
  }
}
