"use client"

import type { FeaturedHeroProduct } from "@lib/data/products"
import { ChevronLeft, ChevronRight } from "@medusajs/icons"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { clx } from "@modules/common/components/ui"
import Autoplay from "embla-carousel-autoplay"
import Fade from "embla-carousel-fade"
import useEmblaCarousel from "embla-carousel-react"
import Image from "next/image"
import { useCallback, useEffect, useState } from "react"

type HeroCarouselProps = {
  products: FeaturedHeroProduct[]
}

const AUTOPLAY_MS = 6000

const HeroCarousel = ({ products }: HeroCarouselProps) => {
  const [plugins] = useState(() => [
    Fade({
      breakpoints: {
        "(prefers-reduced-motion: reduce)": { active: false },
      },
    }),
    Autoplay({
      delay: AUTOPLAY_MS,
      stopOnFocusIn: false,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
      rootNode: (emblaRoot) => emblaRoot.parentElement,
      breakpoints: {
        "(prefers-reduced-motion: reduce)": { active: false },
      },
    }),
  ])
  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      loop: true,
      duration: 24,
      breakpoints: {
        "(prefers-reduced-motion: reduce)": { duration: 0 },
      },
    },
    plugins,
  )
  const [activeIndex, setActiveIndex] = useState(0)

  const syncActiveIndex = useCallback(() => {
    if (emblaApi) {
      setActiveIndex(emblaApi.selectedScrollSnap())
    }
  }, [emblaApi])

  useEffect(() => {
    if (!emblaApi) {
      return
    }

    syncActiveIndex()
    emblaApi.on("select", syncActiveIndex)
    emblaApi.on("reInit", syncActiveIndex)

    return () => {
      emblaApi.off("select", syncActiveIndex)
      emblaApi.off("reInit", syncActiveIndex)
    }
  }, [emblaApi, syncActiveIndex])

  const resetAutoplay = useCallback(() => {
    emblaApi?.plugins().autoplay?.reset()
  }, [emblaApi])

  const showPreviousProduct = useCallback(() => {
    emblaApi?.scrollPrev()
    resetAutoplay()
  }, [emblaApi, resetAutoplay])

  const showNextProduct = useCallback(() => {
    emblaApi?.scrollNext()
    resetAutoplay()
  }, [emblaApi, resetAutoplay])

  const showProduct = useCallback(
    (index: number) => {
      emblaApi?.scrollTo(index)
      resetAutoplay()
    },
    [emblaApi, resetAutoplay],
  )

  if (!products.length) {
    return null
  }

  const hasMultipleProducts = products.length > 1

  return (
    <section
      className="w-full border-b border-ui-border-base bg-ui-bg-base"
      aria-label="精選商品"
      aria-roledescription="輪播"
    >
      <div className="content-container py-4">
        <div
          className="relative aspect-[13/6] min-h-[190px] w-full overflow-hidden rounded border border-ui-border-base small:min-h-[320px]"
          onFocusCapture={() => emblaApi?.plugins().autoplay?.stop()}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node)) {
              emblaApi?.plugins().autoplay?.play()
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") {
              event.preventDefault()
              showPreviousProduct()
            }

            if (event.key === "ArrowRight") {
              event.preventDefault()
              showNextProduct()
            }
          }}
          aria-live="off"
        >
          <div ref={emblaRef} className="h-full overflow-hidden">
            <div className="flex h-full touch-pan-y">
              {products.map((product, index) => {
                const isActive = index === activeIndex

                return (
                  <div
                    id={`featured-hero-${product.id}`}
                    key={product.id}
                    className={clx(
                      "relative h-full min-w-0 flex-[0_0_100%]",
                      !isActive && "pointer-events-none",
                    )}
                    role="group"
                    aria-roledescription="投影片"
                    aria-label={`${index + 1} / ${products.length}`}
                    aria-hidden={!isActive}
                  >
                    <LocalizedClientLink
                      href={`/products/${product.handle}`}
                      className="group block h-full"
                      aria-label={`查看精選商品 ${product.title}`}
                      tabIndex={isActive ? 0 : -1}
                    >
                      <div
                        className="relative flex h-full flex-col justify-end overflow-hidden px-12 py-5 small:p-8"
                        style={{ backgroundColor: product.heroColor }}
                      >
                        {product.heroImage && (
                          <Image
                            src={product.heroImage}
                            alt=""
                            fill
                            priority={index === 0}
                            sizes="(max-width: 640px) 100vw, 1200px"
                            className="object-cover"
                          />
                        )}
                        <div className="relative z-10 w-48 max-w-full border-l border-white/30 bg-white/60 px-3 py-2 text-ui-fg-base backdrop-blur-[1px] small:w-auto small:max-w-[420px] small:px-5 small:py-4">
                          <p className="mb-2 text-xs font-medium leading-4 text-ui-fg-subtle small:mb-3 small:text-sm">
                            精選商品 {product.heroSlot}
                          </p>
                          <h1 className="text-xl font-normal leading-7 [overflow-wrap:anywhere] small:text-4xl small:leading-[3rem]">
                            {product.title}
                          </h1>
                          {product.description && (
                            <p className="mt-4 hidden max-w-[520px] text-small-regular text-ui-fg-subtle small:line-clamp-2 small:text-base-regular">
                              {product.description}
                            </p>
                          )}
                          <span className="hero-carousel-cta mt-3 inline-flex h-9 items-center rounded bg-ui-bg-base px-3 txt-compact-small-plus text-ui-fg-base group-active:scale-[0.97] motion-reduce:group-active:scale-100 small:mt-6 small:h-10 small:px-4">
                            查看商品
                          </span>
                        </div>
                      </div>
                    </LocalizedClientLink>
                  </div>
                )
              })}
            </div>
          </div>

          {hasMultipleProducts && (
            <>
              <button
                type="button"
                className="hero-carousel-control absolute left-1 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-ui-fg-subtle opacity-50 transition-[color,opacity,transform] duration-150 ease-ui-out hover:opacity-80 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-fg-base motion-reduce:transition-colors motion-reduce:active:scale-100 small:left-3"
                aria-label="上一張精選商品"
                title="上一張"
                onClick={showPreviousProduct}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                className="hero-carousel-control absolute right-1 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-ui-fg-subtle opacity-50 transition-[color,opacity,transform] duration-150 ease-ui-out hover:opacity-80 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-fg-base motion-reduce:transition-colors motion-reduce:active:scale-100 small:right-3"
                aria-label="下一張精選商品"
                title="下一張"
                onClick={showNextProduct}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
              <div className="absolute bottom-1 right-1 z-20 flex items-center small:bottom-2 small:right-2">
                {products.map((product, index) => (
                  <button
                    key={product.id}
                    type="button"
                    className="group/dot flex h-8 w-8 items-center justify-center rounded-full active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-fg-base motion-reduce:active:scale-100"
                    aria-label={`切換到精選商品 ${product.heroSlot}`}
                    aria-controls={`featured-hero-${product.id}`}
                    aria-pressed={index === activeIndex}
                    onClick={() => showProduct(index)}
                  >
                    <span
                      className={clx(
                        "h-2 w-2 rounded-full border border-ui-fg-base transition-[background-color,transform] duration-150 ease-ui-out group-hover/dot:scale-125 motion-reduce:transition-colors motion-reduce:group-hover/dot:scale-100",
                        index === activeIndex
                          ? "bg-ui-fg-base"
                          : "bg-transparent",
                      )}
                    />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

export default HeroCarousel
