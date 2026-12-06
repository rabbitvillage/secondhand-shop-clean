import { Metadata } from "next"

import LoginTemplate from "@modules/account/templates/login-template"

export const metadata: Metadata = {
  title: "會員登入",
  description: "登入示範寄售商店會員帳戶。",
}

export default function Login() {
  return <LoginTemplate />
}
