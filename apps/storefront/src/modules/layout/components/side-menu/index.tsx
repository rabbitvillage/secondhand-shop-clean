"use client"

import { Popover, PopoverPanel, Transition } from "@headlessui/react"
import { ArrowRightMini, BarsThree, XMark } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import { Locale } from "@lib/data/locales"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Text, clx } from "@modules/common/components/ui"
import { usePathname } from "next/navigation"
import { Fragment } from "react"
import CountrySelect from "../country-select"
import LanguageSelect from "../language-select"

const SideMenuItems = [
  { name: "首頁", href: "/" },
  { name: "全部商品", href: "/store" },
  { name: "會員", href: "/account" },
  { name: "保留清單", href: "/cart" },
]

type SideMenuProps = {
  regions: HttpTypes.StoreRegion[] | null
  locales: Locale[] | null
  currentLocale: string | null
}

const SideMenu = ({ regions, locales, currentLocale }: SideMenuProps) => {
  const pathname = usePathname()
  const currentPath = pathname.replace(/^\/[^/]+/, "") || "/"

  return (
    <div className="h-full">
      <div className="flex h-full items-center">
        <Popover className="flex h-full">
          {({ open, close }) => (
            <>
              <div className="relative flex h-full">
                <Popover.Button
                  data-testid="nav-menu-button"
                  className="ui-hover-fg ui-pressable group relative flex h-full items-center gap-2 text-ui-fg-subtle focus:outline-none"
                >
                  <BarsThree className="h-4 w-4" />
                  <span>選單</span>
                </Popover.Button>
              </div>

              <Transition
                show={open}
                as={Fragment}
                enter="transition-opacity duration-200 ease-ui-out motion-reduce:duration-0"
                enterFrom="opacity-0"
                enterTo="opacity-100"
                leave="transition-opacity duration-150 ease-ui-out motion-reduce:duration-0"
                leaveFrom="opacity-100"
                leaveTo="opacity-0"
              >
                <div
                  className="fixed inset-0 z-[50] bg-black/20"
                  onClick={close}
                  data-testid="side-menu-backdrop"
                />
              </Transition>

              <Transition
                show={open}
                as={Fragment}
                enter="transition-[transform,opacity] duration-240 ease-drawer motion-reduce:duration-0"
                enterFrom="-translate-x-full opacity-80"
                enterTo="translate-x-0 opacity-100"
                leave="transition-[transform,opacity] duration-180 ease-ui-out motion-reduce:duration-0"
                leaveFrom="translate-x-0 opacity-100"
                leaveTo="-translate-x-full opacity-90"
              >
                <PopoverPanel
                  static
                  className="fixed inset-y-0 left-0 z-[51] flex w-[calc(100vw-1.5rem)] max-w-[360px] flex-col border-r border-ui-border-base bg-white text-ui-fg-base shadow-[0_0_40px_rgba(0,0,0,0.12)] focus:outline-none"
                >
                  <div
                    data-testid="nav-menu-popup"
                    className="flex h-full flex-col"
                  >
                    <div className="flex h-16 shrink-0 items-center justify-between border-b border-ui-border-base px-6">
                      <LocalizedClientLink
                        href="/"
                        onClick={close}
                        className="txt-compact-large-plus text-ui-fg-base"
                      >
                        示範寄售商店
                      </LocalizedClientLink>
                      <button
                        type="button"
                        data-testid="close-menu-button"
                        onClick={close}
                        aria-label="關閉選單"
                        className="ui-hover-fg ui-pressable flex h-10 w-10 items-center justify-center text-ui-fg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-fg-base"
                      >
                        <XMark className="h-5 w-5" />
                      </button>
                    </div>

                    <nav
                      aria-label="主要選單"
                      className="flex-1 overflow-y-auto px-6 py-8"
                    >
                      <ul className="divide-y divide-ui-border-base border-y border-ui-border-base">
                        {SideMenuItems.map(({ name, href }) => {
                          const isActive =
                            currentPath === href ||
                            (href !== "/" && currentPath.startsWith(`${href}/`))

                          return (
                            <li key={name}>
                              <LocalizedClientLink
                                href={href}
                                className={clx(
                                  "side-menu-link ui-pressable-subtle group flex min-h-[56px] items-center justify-between text-base-regular",
                                  isActive
                                    ? "text-ui-fg-base"
                                    : "text-ui-fg-subtle",
                                )}
                                onClick={close}
                                aria-current={isActive ? "page" : undefined}
                                data-testid={`${name.toLowerCase()}-link`}
                              >
                                <span>{name}</span>
                                <ArrowRightMini className="side-menu-link-icon h-4 w-4 text-ui-fg-muted" />
                              </LocalizedClientLink>
                            </li>
                          )
                        })}
                      </ul>
                    </nav>

                    <div className="shrink-0 border-t border-ui-border-base px-6 pb-6 pt-5">
                      <div className="flex flex-col gap-y-3">
                        {!!locales?.length && (
                          <LanguageSelect
                            locales={locales}
                            currentLocale={currentLocale}
                          />
                        )}
                        {!!regions?.length && (
                          <CountrySelect regions={regions} />
                        )}
                      </div>
                      <Text className="mt-5 txt-compact-small text-ui-fg-muted">
                        © {new Date().getFullYear()} 示範寄售商店
                      </Text>
                    </div>
                  </div>
                </PopoverPanel>
              </Transition>
            </>
          )}
        </Popover>
      </div>
    </div>
  )
}

export default SideMenu
