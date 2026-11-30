import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8')

// Reads the colour tokens straight from src/index.css so a future edit can't quietly
// drop text below the WCAG AA ratio of 4.5:1 in either theme.

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`)
  const block = css.slice(start, css.indexOf('\n}', start))
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map(match => [match[1], match[2]]))
}

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map(value => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

const themes: [string, Record<string, string>][] = [
  ['light', tokens(':root')],
  ['dark', { ...tokens(':root'), ...tokens(":root[data-theme='dark']") }],
]

describe.each(themes)('%s theme contrast', (_name, t) => {
  it.each(['bg', 'card', 'surface', 'readonly-surface'])('muted text is at least 4.5:1 on %s', (surface) => {
    expect(ratio(t.muted, t[surface])).toBeGreaterThanOrEqual(4.5)
  })

  it.each(['card', 'readonly-surface'])('placeholder text is at least 4.5:1 on %s', (surface) => {
    expect(ratio(t.placeholder, t[surface])).toBeGreaterThanOrEqual(4.5)
  })

  it.each(['danger', 'success', 'accent', 'text'])('%s text is at least 4.5:1 on the cards and page', (token) => {
    expect(ratio(t[token], t.card)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(t[token], t.bg)).toBeGreaterThanOrEqual(4.5)
  })

  it('button text reads on the accent fill', () => {
    expect(ratio(t['button-text'], t.accent)).toBeGreaterThanOrEqual(4.5)
  })

  it('text on the blue station strips reads on the fill', () => {
    expect(ratio(t['on-fill'], t.fill)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(t['on-fill-muted'], t.fill)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('driver status pills', () => {
  it.each([
    ['#92400e', '#fef3c7'], ['#9a3412', '#ffedd5'], ['#1e40af', '#dbeafe'],
    ['#166534', '#dcfce7'], ['#991b1b', '#fee2e2'],
  ])('%s on %s', (text, background) => {
    expect(ratio(text, background)).toBeGreaterThanOrEqual(4.5)
  })
})
