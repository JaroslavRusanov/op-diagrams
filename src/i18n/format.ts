import i18n from './index'

const decimalSeparators = new Map<string, string>()
const numberFormats = new Map<string, Intl.NumberFormat>()

function decimalSeparator(locale: string): string {
  let separator = decimalSeparators.get(locale)
  if (separator === undefined) {
    try {
      separator = new Intl.NumberFormat(locale).formatToParts(1.5).find((part) => part.type === 'decimal')?.value ?? '.'
    } catch {
      separator = '.'
    }
    decimalSeparators.set(locale, separator)
  }
  return separator
}

function numberFormat(locale: string): Intl.NumberFormat {
  let format = numberFormats.get(locale)
  if (format === undefined) {
    format = new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 20 })
    numberFormats.set(locale, format)
  }
  return format
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return String(value)
  const locale = i18n.language || 'ru'
  const separator = decimalSeparator(locale)
  const fallback = String(value).replace('.', separator)
  try {
    const formatted = numberFormat(locale).format(value)
    return formatted.replace(separator, '.') === String(value) ? formatted : fallback
  } catch {
    return fallback
  }
}
