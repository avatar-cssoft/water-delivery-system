import { describe, expect, it } from 'vitest'
import { csvCell, toCsv } from './download'

describe('CSV export', () => {
  it('quotes cells with commas, quotes and line breaks', () => {
    expect(csvCell('Cruz, Ana')).toBe('"Cruz, Ana"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('a\nb')).toBe('"a\nb"')
    expect(csvCell(null)).toBe('')
  })

  it('stops a cell from running as a spreadsheet formula, but keeps negative numbers', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"')
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)")
    expect(csvCell('-12.50')).toBe('-12.50')
  })

  it('joins rows with CRLF', () => {
    expect(toCsv(['Order', 'Total'], [['WD-1', '80.00']])).toBe('Order,Total\r\nWD-1,80.00')
  })
})
