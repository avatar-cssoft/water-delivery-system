export default function ProductPhotoPlaceholder() {
  return (
    <div className="product-photo grid aspect-square w-full place-items-center overflow-hidden" aria-hidden="true">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <circle cx="9" cy="9" r="1.5" />
        <path d="m4 17 5-5 3 3 4-5 5 6" />
      </svg>
    </div>
  )
}
