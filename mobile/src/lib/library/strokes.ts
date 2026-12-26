export function strokeDiagram(svg: string | null | undefined, ink: string, numbers: string) {
  if (!svg?.includes("<svg") || !/<path\b[^>]*\bd=/.test(svg)) return
  return svg
    .slice(svg.indexOf("<svg"))
    .replace(/stroke:\s*#000000/g, "stroke:" + ink)
    .replace(/fill:\s*#808080/g, "fill:" + numbers)
}
