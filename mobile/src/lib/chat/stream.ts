type Reader = { read: () => Promise<{ done: boolean; value?: Uint8Array }>; cancel: () => Promise<unknown> }
type Body = { getReader: () => Reader }

export async function* readLines(body: Body): AsyncGenerator<string[]> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  try {
    while (true) {
      const { done, value } = await reader.read()
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
      const lines = buffer.split(/\r?\n/)
      buffer = done ? "" : lines.pop()!
      const filled = lines.filter((line) => line.trim())
      if (filled.length) yield filled
      if (done) return
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}
