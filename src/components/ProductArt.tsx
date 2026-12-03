import type { ProductKind } from '../lib/api/products'

type Shape = 'round' | 'slim' | 'jug' | 'bottle'

/** Picks a drawing from the product's name and container size ("5 gallons", "500 milliliters"). */
function productShape(name: string, containerSize: string): Shape {
  if (/slim|faucet/i.test(name)) return 'slim'
  const match = containerSize.trim().match(/^(\d+(?:\.\d+)?)\s*(gallon|liter|milliliter)/i)
  if (!match) return 'round'
  const amount = Number(match[1])
  const unit = match[2].toLowerCase()
  const liters = unit === 'gallon' ? amount * 3.785 : unit === 'liter' ? amount : amount / 1000
  if (liters >= 11) return 'round'
  if (liters >= 3) return 'jug'
  return 'bottle'
}

/**
 * A drawn container for a product card. Decorative: the card's heading and text
 * carry the product's name, size and kind. Colours come from the theme tokens.
 */
export default function ProductArt({ name, containerSize, kind }: { name: string; containerSize: string; kind: ProductKind }) {
  const shape = productShape(name, containerSize)
  return (
    <div className="product-art" aria-hidden="true">
      <span className="product-art-shadow" />
      <svg viewBox="0 0 120 140" width="104" height="121">
        {shape === 'round' && <>
          <rect className="art-body" x="24" y="30" width="72" height="102" rx="26" />
          <rect className="art-water" x="30" y="60" width="60" height="66" rx="20" />
          <path className="art-rib" d="M26 72h68M26 100h68" />
          <rect className="art-neck" x="50" y="18" width="20" height="14" rx="3" />
          <rect className="art-cap" x="46" y="8" width="28" height="12" rx="4" />
          <rect className="art-shine" x="36" y="40" width="7" height="52" rx="3.5" />
        </>}
        {shape === 'slim' && <>
          <rect className="art-body" x="28" y="26" width="66" height="106" rx="10" />
          <rect className="art-water" x="33" y="56" width="56" height="71" rx="7" />
          <rect className="art-cap" x="12" y="108" width="18" height="10" rx="3" />
          <rect className="art-cap" x="16" y="117" width="6" height="8" rx="2" />
          <rect className="art-cap" x="52" y="12" width="20" height="16" rx="3" />
          <rect className="art-shine" x="39" y="38" width="7" height="56" rx="3.5" />
        </>}
        {shape === 'jug' && <>
          <path className="art-handle" d="M44 36h32" />
          <rect className="art-body" x="30" y="44" width="60" height="88" rx="14" />
          <rect className="art-water" x="35" y="70" width="50" height="57" rx="10" />
          <rect className="art-cap" x="52" y="30" width="16" height="16" rx="3" />
          <rect className="art-shine" x="40" y="52" width="6" height="44" rx="3" />
        </>}
        {shape === 'bottle' && <>
          <path className="art-body" d="M50 30h20v10c8 4 12 10 12 18v66a8 8 0 0 1-8 8H46a8 8 0 0 1-8-8V58c0-8 4-14 12-18Z" />
          <path className="art-water" d="M43 74h34v48a5 5 0 0 1-5 5H48a5 5 0 0 1-5-5Z" />
          <rect className="art-cap" x="48" y="18" width="24" height="14" rx="3" />
          <rect className="art-shine" x="47" y="56" width="5" height="44" rx="2.5" />
        </>}
        {kind === 'new_container' && <>
          <rect className="art-label" x="38" y="80" width="44" height="18" rx="4" />
          <text className="art-label-text" x="60" y="93" textAnchor="middle">NEW</text>
        </>}
      </svg>
    </div>
  )
}
