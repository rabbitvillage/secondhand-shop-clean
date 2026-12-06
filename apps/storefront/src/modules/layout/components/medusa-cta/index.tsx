import { Text } from "@modules/common/components/ui"

import Codex from "../../../common/icons/codex"
import Medusa from "../../../common/icons/medusa"
import NextJs from "../../../common/icons/nextjs"

const MedusaCTA = () => {
  return (
    <Text className="flex gap-x-2 txt-compact-small-plus items-center whitespace-nowrap">
      採用技術
      <a href="https://www.medusajs.com" target="_blank" rel="noreferrer">
        <Medusa fill="#9ca3af" className="fill-[#9ca3af]" />
      </a>
      &
      <a href="https://nextjs.org" target="_blank" rel="noreferrer">
        <NextJs fill="#9ca3af" />
      </a>
      &
      <a
        href="https://openai.com/codex/"
        target="_blank"
        rel="noreferrer"
        aria-label="OpenAI Codex 官網"
        title="OpenAI Codex"
      >
        <Codex aria-hidden="true" />
      </a>
    </Text>
  )
}

export default MedusaCTA
