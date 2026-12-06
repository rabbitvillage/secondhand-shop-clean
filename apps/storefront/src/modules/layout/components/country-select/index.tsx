"use client"

import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
  Transition,
} from "@headlessui/react"
import { ArrowRightMini } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import { updateRegion } from "@lib/data/cart"
import { clx } from "@modules/common/components/ui"
import { useParams, usePathname } from "next/navigation"
import { Fragment, useEffect, useMemo, useState } from "react"
import ReactCountryFlag from "react-country-flag"

type CountryOption = {
  country: string
  region: string
  label: string
}

type CountrySelectProps = {
  regions: HttpTypes.StoreRegion[]
}

const getLocalizedCountryName = (countryCode: string, fallback: string) => {
  try {
    const displayNames = new Intl.DisplayNames(["zh-Hant"], {
      type: "region",
    })
    return displayNames.of(countryCode.toUpperCase()) ?? fallback
  } catch {
    return fallback
  }
}

const CountrySelect = ({ regions }: CountrySelectProps) => {
  const [current, setCurrent] = useState<CountryOption | undefined>(undefined)

  const { countryCode } = useParams()
  const currentPath = usePathname().split(`/${countryCode}`)[1]

  const options = useMemo(() => {
    return regions
      ?.map((r) => {
        return r.countries?.map((c) => ({
          country: c.iso_2 ?? "",
          region: r.id,
          label: c.display_name ?? "",
        }))
      })
      .flat()
      .filter((o): o is CountryOption => !!o)
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [regions])

  useEffect(() => {
    if (countryCode) {
      const option = options?.find((o) => o?.country === countryCode)
      setCurrent(option)
    }
  }, [options, countryCode])

  const handleChange = (option: CountryOption) => {
    updateRegion(option.country, currentPath)
  }

  return (
    <div className="relative w-full">
      <Listbox
        as="div"
        onChange={handleChange}
        defaultValue={
          countryCode
            ? options?.find((o) => o?.country === countryCode)
            : undefined
        }
      >
        {({ open }) => (
          <>
            <ListboxButton className="ui-hover-fg ui-pressable-subtle flex min-h-10 w-full items-center justify-between gap-4 text-left text-ui-fg-subtle focus:outline-none">
              <span className="txt-compact-small flex min-w-0 items-center gap-x-2">
                <span className="shrink-0">配送地區</span>
                {current && (
                  <span className="flex min-w-0 items-center gap-x-2 text-ui-fg-base">
                    <ReactCountryFlag
                      svg
                      style={{ width: "16px", height: "16px" }}
                      countryCode={current.country ?? ""}
                    />
                    <span className="truncate">
                      {getLocalizedCountryName(current.country, current.label)}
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
                {options?.map((option) => (
                  <ListboxOption
                    key={option.country}
                    value={option}
                    className="select-option flex cursor-pointer items-center gap-x-2 px-3 py-2"
                  >
                    <ReactCountryFlag
                      svg
                      style={{ width: "16px", height: "16px" }}
                      countryCode={option.country ?? ""}
                    />
                    {getLocalizedCountryName(option.country, option.label)}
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

export default CountrySelect
