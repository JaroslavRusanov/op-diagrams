import { labelLines, LABEL_LINE_HEIGHT } from './labelText'

export function LabelLines({ value, x }: { value: string; x: number }) {
  const lines = labelLines(value)
  if (lines.length === 1) return <>{value}</>
  return <>{lines.map((line, index) =>
    <tspan key={index} x={x} dy={index === 0 ? 0 : LABEL_LINE_HEIGHT}>{line || '\u200b'}</tspan>)}</>
}
