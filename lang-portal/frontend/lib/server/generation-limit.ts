import "server-only"

export function generationLimit({ learner = 6, everyone = 30, active: slots = 4 } = {}) {
  const active = new Set<string>()
  let recent: { userId: string; at: number }[] = []

  return (userId: string) => {
    const now = Date.now()
    recent = recent.filter((start) => start.at > now - 60_000)
    if (
      active.has(userId) ||
      active.size >= slots ||
      recent.length >= everyone ||
      recent.filter((start) => start.userId === userId).length >= learner
    )
      return null
    active.add(userId)
    recent.push({ userId, at: now })
    return () => active.delete(userId)
  }
}
