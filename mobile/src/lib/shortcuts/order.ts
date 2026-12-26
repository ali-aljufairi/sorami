export const shortcutLimit = 3

export function moveItem<T>(items: readonly T[], from: number, to: number) {
  const next = [...items]
  if (from === to || from < 0 || to < 0 || from >= next.length || to >= next.length) return next
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

export function rankItems<T extends { type: string }>(items: readonly T[], order: readonly string[]) {
  const rank = ({ type }: T) => (order.includes(type) ? order.indexOf(type) : order.length)
  return [...items].sort((a, b) => rank(a) - rank(b))
}

export function visitedActivity(path: string, items: readonly { type: string; session?: boolean }[]) {
  const [, root, type, session] = path.split("/")
  if (root !== "study") return
  return items.find((item) => item.type === type && (!item.session || session))?.type
}

export function rememberVisit(recent: readonly string[], type: string) {
  return [type, ...recent.filter((value) => value !== type)]
}

export function togglePin(pinned: readonly string[], type: string) {
  if (pinned.includes(type)) return pinned.filter((value) => value !== type)
  return pinned.length < shortcutLimit ? [...pinned, type] : [...pinned]
}

export function recentShortcuts(history: readonly string[], pinned: readonly string[]) {
  return history.filter((type) => !pinned.includes(type)).slice(0, shortcutLimit)
}
