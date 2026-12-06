import { Metadata } from "next"
import { notFound } from "next/navigation"

type ContentPage = {
  title: string
  description: string
  sections: Array<{
    title: string
    paragraphs: string[]
  }>
}

const CONTENT_PAGES: Record<string, ContentPage> = {
  "privacy-policy": {
    title: "隱私權政策",
    description: "說明本店如何使用與保護會員資料。",
    sections: [
      {
        title: "蒐集的資料",
        paragraphs: [
          "註冊會員時，本店會保存您主動提供的姓名、電子信箱、電話與地址資料，用於會員識別、保留清單、配送聯絡及訂單服務。",
          "付款功能目前尚未啟用，本店不會透過此網站蒐集信用卡或其他付款工具資料。",
        ],
      },
      {
        title: "資料用途與保存",
        paragraphs: [
          "會員資料只用於提供商店服務、處理您的要求及維護帳戶安全，不會出售給第三方。",
          "本店會依營運需要與適用法令保存資料；您可聯絡本店要求查詢、更正或刪除會員資料。",
        ],
      },
      {
        title: "正式營運前複核",
        paragraphs: [
          "目前網站仍屬測試環境。正式營運前，本政策將依實際營業主體、聯絡方式、部署地點與適用法令完成複核。",
        ],
      },
    ],
  },
  "terms-of-use": {
    title: "使用條款",
    description: "說明本店會員與商品服務的基本使用規則。",
    sections: [
      {
        title: "會員帳戶",
        paragraphs: [
          "您應提供正確資料並妥善保管帳戶密碼。若發現帳戶遭未授權使用，請儘速聯絡本店。",
        ],
      },
      {
        title: "貼身私物商品資訊",
        paragraphs: [
          "貼身私物為個人穿著後的單件商品，可能具有使用痕跡、色差、氣味或個別瑕疵，實際狀況以商品頁照片與文字說明為準。",
          "保留清單只表示購買意願，在本店確認商品與訂單前，不構成已完成付款或交易。",
        ],
      },
      {
        title: "測試環境",
        paragraphs: [
          "目前網站尚未啟用正式金流，測試資料不得視為真實訂單或付款證明。正式營運前，本條款將依實際服務流程與適用法令完成複核。",
        ],
      },
    ],
  },
  "customer-service": {
    title: "顧客服務",
    description: "協助處理會員帳戶、商品資訊與保留清單相關問題。",
    sections: [
      {
        title: "服務範圍",
        paragraphs: [
          "如需確認商品的尺寸、材質、清洗狀態、味道或瑕疵細節，可在保留商品前向本店提出詢問。",
          "會員登入、個人資料與保留清單若有異常，也可透過正式營運後公布的聯絡管道尋求協助。",
        ],
      },
      {
        title: "聯絡方式",
        paragraphs: [
          "目前網站仍屬測試環境，尚未開放對外客服信箱與電話。正式營運前，本頁會補上可核實的聯絡方式與服務時段。",
        ],
      },
      {
        title: "貼身私物處理原則",
        paragraphs: [
          "每件貼身私物的狀態皆不相同；本店會依商品頁照片、文字說明與實際庫存協助確認，不以其他相似商品的資訊替代。",
        ],
      },
    ],
  },
}

type ContentPageProps = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({
  params,
}: ContentPageProps): Promise<Metadata> {
  const { slug } = await params
  const page = CONTENT_PAGES[slug]

  if (!page) {
    return {}
  }

  return {
    title: page.title,
    description: page.description,
  }
}

export default async function ContentPage({ params }: ContentPageProps) {
  const { slug } = await params
  const page = CONTENT_PAGES[slug]

  if (!page) {
    notFound()
  }

  return (
    <main className="content-container py-12 small:py-16">
      <article className="mx-auto max-w-3xl">
        <header className="border-b border-ui-border-base pb-6">
          <h1 className="text-2xl font-medium text-ui-fg-base small:text-3xl">
            {page.title}
          </h1>
          <p className="mt-3 text-base-regular text-ui-fg-subtle">
            {page.description}
          </p>
        </header>

        <div className="divide-y divide-ui-border-base">
          {page.sections.map((section) => (
            <section key={section.title} className="py-7">
              <h2 className="text-lg font-medium text-ui-fg-base">
                {section.title}
              </h2>
              <div className="mt-3 space-y-3 text-base-regular leading-7 text-ui-fg-subtle">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </article>
    </main>
  )
}
