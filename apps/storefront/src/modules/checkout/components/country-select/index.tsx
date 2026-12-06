import { forwardRef, useImperativeHandle, useMemo, useRef } from "react"

import NativeSelect, {
  NativeSelectProps,
} from "@modules/common/components/native-select"
import { HttpTypes } from "@medusajs/types"

const COUNTRY_LABEL_OVERRIDES: Record<string, string> = {
  tw: "台灣",
}

const CountrySelect = forwardRef<
  HTMLSelectElement,
  NativeSelectProps & {
    region?: HttpTypes.StoreRegion
    regions?: HttpTypes.StoreRegion[]
  }
>(
  (
    { placeholder = "Country", region, regions, defaultValue, ...props },
    ref,
  ) => {
    const innerRef = useRef<HTMLSelectElement>(null)

    useImperativeHandle<HTMLSelectElement | null, HTMLSelectElement | null>(
      ref,
      () => innerRef.current,
    )

    const countryOptions = useMemo(() => {
      const availableRegions = regions?.length
        ? regions
        : region
          ? [region]
          : []
      const countries = new Map<string, string>()

      for (const availableRegion of availableRegions) {
        for (const country of availableRegion.countries ?? []) {
          if (country.iso_2 && !countries.has(country.iso_2)) {
            countries.set(
              country.iso_2,
              COUNTRY_LABEL_OVERRIDES[country.iso_2] ??
                country.display_name ??
                country.iso_2.toUpperCase(),
            )
          }
        }
      }

      return Array.from(countries, ([value, label]) => ({ value, label }))
    }, [region, regions])

    return (
      <NativeSelect
        ref={innerRef}
        placeholder={placeholder}
        defaultValue={defaultValue}
        {...props}
      >
        {countryOptions?.map(({ value, label }, index) => (
          <option key={index} value={value}>
            {label}
          </option>
        ))}
      </NativeSelect>
    )
  },
)

CountrySelect.displayName = "CountrySelect"

export default CountrySelect
