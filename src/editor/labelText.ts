export const LABEL_LINE_HEIGHT = 16

export function labelLines(value: string): string[] {
  return value.split(/\r\n|\r|\n/)
}
