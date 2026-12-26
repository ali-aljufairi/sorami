type CallErrorDetails = {
  type?: string
  stage?: string
  status?: number
  code?: string
  nestedType?: string
  message: string
}

const MESSAGE_KEYS = ["message", "errorMsg", "errorDetail", "error", "reason"] as const

function findMessage(value: unknown, depth = 0): string | undefined {
  if (depth > 4 || value == null) return undefined
  if (typeof value === "string") return value.trim() || undefined
  if (Array.isArray(value)) {
    const parts = value.map((item) => findMessage(item, depth + 1)).filter(Boolean)
    return parts.length ? parts.join("; ") : undefined
  }
  if (value instanceof Error) return value.message || value.name
  if (typeof value === "object") {
    const record = value as Record<string, unknown>
    for (const key of MESSAGE_KEYS) {
      const found = findMessage(record[key], depth + 1)
      if (found) return found
    }
  }
  return undefined
}

function findStatus(value: unknown, depth = 0): number | undefined {
  if (depth > 4 || !value || typeof value !== "object") return undefined
  const record = value as Record<string, unknown>
  for (const key of ["statusCode", "status"]) {
    const candidate = record[key]
    if (typeof candidate === "number" && Number.isFinite(candidate)) return candidate
  }
  for (const key of MESSAGE_KEYS) {
    const found = findStatus(record[key], depth + 1)
    if (found !== undefined) return found
  }
  return undefined
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {}
}

function asText(value: unknown) {
  return value == null ? undefined : String(value)
}

function describeCallError(error: unknown): CallErrorDetails {
  if (typeof error === "string") return { message: error }
  if (error instanceof Error) {
    return { message: error.message || error.name, code: asText((error as { code?: unknown }).code) }
  }
  const record = asRecord(error)
  const nested = asRecord(record.error)
  return {
    type: typeof record.type === "string" ? record.type : undefined,
    stage: typeof record.stage === "string" ? record.stage : undefined,
    status: findStatus(error),
    code: asText(record.code ?? nested.code),
    nestedType: typeof nested.type === "string" ? nested.type : undefined,
    message: findMessage(error) ?? "Unknown call error",
  }
}

export function isRecoverableError(error: unknown) {
  const details = describeCallError(error)
  const { status } = details
  if (status !== undefined && status >= 400 && status < 500 && status !== 408) return false
  const description = [details.message, details.type, details.code, details.nestedType]
    .join(" ")
    .toLowerCase()
  if (/unauthorized|forbidden|invalid|permission|not allowed|not found|401|403|404/.test(description))
    return false
  return /network|timeout|timed out|connection|socket|disconnected|failed to connect|failed to fetch/.test(
    description,
  )
}
