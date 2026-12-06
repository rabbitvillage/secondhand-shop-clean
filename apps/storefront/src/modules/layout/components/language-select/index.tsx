"use client"

import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
  Transition,
} from "@headlessui/react"
import { ArrowRightMini } from "@medusajs/icons"
import { updateLocale } from "@lib/data/locale-actions"
import { Locale } from "@lib/data/locales"
import { clx } from "@modules/common/components/ui"
import { useRouter } from "next/navigation"
import { Fragment, useEffect, useMemo, useState, useTransition } from "react"
import ReactCountryFlag from "react-country-flag"

type LanguageOption = {
  code: string
  name: string
  localizedName: string
  countryCode: string
}

const getCountryCodeFromLocale = (localeCode: string): string => {
  try {
    const locale = new Intl.Locale(localeCode)
    if (locale.region) {
      return locale.region.toUpperCase()
    }
    const maximized = locale.maximize()
    return maximized.region?.toUpperCase() ?? localeCode.toUpperCase()
  } catch {
    const parts = localeCode.split(/[-_]/)
    return parts.length > 1 ? parts[1].toUpperCase() : parts[0].toUpperCase()
  }
}

type LanguageSelectProps = {
  locales: Locale[]
  currentLocale: string | null
}

const getLocalizedLanguageName = (
  code: string,
  fallbackName: string,
  displayLocale: string = "zh-Hant",
): string => {
  try {
    const displayNames = new Intl.DisplayNames([displayLocale], {
      type: "language",
    })
    return displayNames.of(code) ?? fallbackName
  } catch {
    return fallbackName
  }
}

const DEFAULT_OPTION: LanguageOption = {
  code: "",
  name: "Default",
  localizedName: "預設",
  countryCode: "",
}

const LanguageSelect = ({ locales, currentLocale }: LanguageSelectProps) => {
  const [current, setCurrent] = useState<LanguageOption | undefined>(undefined)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const options = useMemo(() => {
    const localeOptions = locales.map((locale) => ({
      code: locale.code,
      name: locale.name,
      localizedName: getLocalizedLanguageName(
        locale.code,
        locale.name,
        currentLocale ?? "zh-Hant",
      ),
      countryCode: getCountryCodeFromLocale(locale.code),
    }))
    return [DEFAULT_OPTION, ...localeOptions]
  }, [locales, currentLocale])

  useEffect(() => {
    if (currentLocale) {
      const option = options.find(
        (o) => o.code.toLowerCase() === currentLocale.toLowerCase(),
      )
      setCurrent(option ?? DEFAULT_OPTION)
    } else {
      setCurrent(DEFAULT_OPTION)
    }
  }, [options, currentLocale])

  const handleChange = (option: LanguageOption) => {
    startTransition(async () => {
      await updateLocale(option.code)
      router.refresh()
    })
  }

  return (
    <div className="relative w-full">
      <Listbox
        as="div"
        onChange={handleChange}
        defaultValue={
          currentLocale
            ? (options.find(
                (o) => o.code.toLowerCase() === currentLocale.toLowerCase(),
              ) ?? DEFAULT_OPTION)
            : DEFAULT_OPTION
        }
        disabled={isPending}
      >
        {({ open }) => (
          <>
            <ListboxButton className="ui-hover-fg ui-pressable-subtle flex min-h-10 w-full items-center justify-between gap-4 text-left text-ui-fg-subtle focus:outline-none">
              <span className="txt-compact-small flex min-w-0 items-center gap-x-2">
                <span className="shrink-0">語言</span>
                {current && (
                  <span className="flex min-w-0 items-center gap-x-2 text-ui-fg-base">
                    {current.countryCode && (
                      <ReactCountryFlag
                        svg
                        style={{ width: "16px", height: "16px" }}
                        countryCode={current.countryCode}
                      />
                    )}
                    <span className="truncate">
                      {isPending ? "處理中" : current.localizedName}
                    </span>
                  </span>
                )}
              </span>
              <ArrowRightMini
                className={clx(
                  "h-4 w-4 shrink-0 transition-transform duration-150 ease-ui-out motion-reduce:transition-none",
                  open ? "-rotate-90" : "",
                )}
              />
            </ListboxButton>

            <Transition
              show={open}
              as={Fragment}
              enter="transition-[transform,opacity] duration-150 ease-ui-out motion-reduce:transition-opacity"
              enterFrom="translate-y-1 scale-[0.98] opacity-0 motion-reduce:translate-y-0 motion-reduce:scale-100"
              enterTo="translate-y-0 opacity-100"
              leave="transition-[transform,opacity] duration-100 ease-ui-out motion-reduce:transition-opacity"
              leaveFrom="translate-y-0 opacity-100"
              leaveTo="translate-y-1 scale-[0.98] opacity-0 motion-reduce:translate-y-0 motion-reduce:scale-100"
            >
              <ListboxOptions
                className="absolute bottom-[calc(100%+8px)] left-0 z-[60] max-h-[280px] w-full origin-bottom overflow-y-auto border border-ui-border-base bg-white py-1 text-small-regular text-ui-fg-base shadow-elevation-flyout focus:outline-none"
                static
              >
                {options.map((option) => (
                  <ListboxOption
                    key={option.code || "default"}
                    value={option}
                    className="select-option flex cursor-pointer items-center gap-x-2 px-3 py-2"
                  >
                    {option.countryCode ? (
                      <ReactCountryFlag
                        svg
                        style={{ width: "16px", height: "16px" }}
                        countryCode={option.countryCode}
                      />
                    ) : (
                      <span className="h-4 w-4" />
                    )}
                    {option.localizedName}
                  </ListboxOption>
                ))}
              </ListboxOptions>
            </Transition>
          </>
        )}
      </Listbox>
    </div>
  )
}

export default LanguageSelect
