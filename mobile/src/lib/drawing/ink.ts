export type Point = { x: number; y: number }
export type Stroke = { erase: boolean; points: Point[] }

export const inkWidth = 9
export const eraserWidth = 44
export const inkColor = "#10213c"

export const strokeWidth = (erase: boolean) => (erase ? eraserWidth : inkWidth)

export function strokePath(points: readonly Point[]) {
  if (!points.length) return ""
  const format = ({ x, y }: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`
  const [first, ...rest] = points
  return `M${format(first)}` + (rest.length ? rest : [first]).map((point) => `L${format(point)}`).join("")
}

function distance(point: Point, from: Point, to: Point) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = dx * dx + dy * dy
  const t = length
    ? Math.max(0, Math.min(1, ((point.x - from.x) * dx + (point.y - from.y) * dy) / length))
    : 0
  return Math.hypot(point.x - from.x - t * dx, point.y - from.y - t * dy)
}

function samples(points: readonly Point[]) {
  return points.flatMap((to, index) => {
    const from = points[Math.max(0, index - 1)]
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / inkWidth))
    return Array.from({ length: steps }, (_, step) => ({
      x: from.x + ((to.x - from.x) * (step + 1)) / steps,
      y: from.y + ((to.y - from.y) * (step + 1)) / steps,
    }))
  })
}

export function hasVisibleInk(strokes: readonly Stroke[], width: number, height: number) {
  const reach = (eraserWidth - inkWidth) / 2
  return strokes.some((stroke, index) => {
    if (stroke.erase) return false
    const erasers = strokes.slice(index + 1).filter((later) => later.erase)
    return samples(stroke.points).some(
      (point) =>
        point.x >= 0 &&
        point.y >= 0 &&
        point.x <= width &&
        point.y <= height &&
        !erasers.some(({ points }) =>
          points.some((to, i) => distance(point, points[Math.max(0, i - 1)], to) <= reach),
        ),
    )
  })
}

export function guidePaths(svg?: string | null) {
  if (!svg) return []
  return Array.from(
    svg.matchAll(/<path\b[^>]*?\sd=(?:"([^"]+)"|'([^']+)')/g),
    (match) => match[1] ?? match[2],
  )
}
