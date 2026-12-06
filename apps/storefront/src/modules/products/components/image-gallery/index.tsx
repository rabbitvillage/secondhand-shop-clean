import { HttpTypes } from "@medusajs/types"
import { Container, clx } from "@modules/common/components/ui"
import SoldOutOverlay from "@modules/products/components/sold-out-overlay"
import Image from "next/image"

type ImageGalleryProps = {
  images: HttpTypes.StoreProductImage[]
  soldOut?: boolean
}

const ImageGallery = ({ images, soldOut = false }: ImageGalleryProps) => {
  return (
    <div className="flex items-start relative">
      <div className="flex flex-col flex-1 small:mx-16 gap-y-4">
        {images.map((image, index) => {
          return (
            <Container
              key={image.id}
              className="relative aspect-[29/34] w-full overflow-hidden bg-ui-bg-subtle"
              id={image.id}
            >
              {!!image.url && (
                <Image
                  src={image.url}
                  priority={index <= 2 ? true : false}
                  className={clx(
                    "absolute inset-0 rounded-rounded transition-none",
                    soldOut && "scale-[1.03] blur-[8px]",
                  )}
                  alt={`商品圖片 ${index + 1}`}
                  fill
                  sizes="(max-width: 576px) 280px, (max-width: 768px) 360px, (max-width: 992px) 480px, 800px"
                  style={{
                    objectFit: "cover",
                  }}
                />
              )}
              {soldOut && <SoldOutOverlay />}
            </Container>
          )
        })}
      </div>
    </div>
  )
}

export default ImageGallery
