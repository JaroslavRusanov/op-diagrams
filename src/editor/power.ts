export function formatTransformerPower(powerKva: number | null | undefined): string {
  if (powerKva == null) return ''
  const power = powerKva < 1000 ? powerKva : powerKva / 1000
  return `${String(power).replace('.', ',')} ${powerKva < 1000 ? 'кВА' : 'МВА'}`
}
