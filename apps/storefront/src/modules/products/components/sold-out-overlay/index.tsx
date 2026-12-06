const SoldOutOverlay = () => {
  return (
    <div
      aria-label="已售罄"
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/20 px-4 backdrop-blur-[2px]"
      data-testid="sold-out-overlay"
    >
      <span className="rounded-full border border-white/70 bg-black/65 px-5 py-2 text-center text-xl font-semibold tracking-[0.18em] text-white shadow-elevation-flyout small:px-7 small:py-3 small:text-3xl">
        已售罄
      </span>
    </div>
  )
}

export default SoldOutOverlay
