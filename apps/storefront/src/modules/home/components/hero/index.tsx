import { listFeaturedHeroProducts } from "@lib/data/products"
import HeroCarousel from "./hero-carousel"

const Hero = async ({ countryCode }: { countryCode: string }) => {
  const products = await listFeaturedHeroProducts({ countryCode })

  return <HeroCarousel products={products} />
}

export default Hero
