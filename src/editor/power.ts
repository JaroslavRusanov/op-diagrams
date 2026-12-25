import i18n from '../i18n'
import { formatNumber } from '../i18n/format'

export function formatTransformerPower(powerKva: number | null | undefined): string {
  if (powerKva == null) return ''
  const power = powerKva < 1000 ? powerKva : powerKva / 1000
  const unit = i18n.t(powerKva < 1000 ? 'common:units.kva' : 'common:units.mva')
  return `${formatNumber(power)} ${unit}`
}
