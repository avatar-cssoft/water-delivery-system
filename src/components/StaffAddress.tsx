/** A delivery address as two lines: street and barangay, then the wider area in muted text. */
export default function StaffAddress({ address }: { address: string | null | undefined }) {
  const [line = '', barangay = '', ...rest] = (address ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  const primary = [line, barangay].filter(Boolean).join(', ')
  const secondary = rest.join(', ')

  if (!primary) return <>—</>

  return (
    <>
      <span className="cell-main">{primary}</span>
      {secondary && <span className="cell-sub">{secondary}</span>}
    </>
  )
}
