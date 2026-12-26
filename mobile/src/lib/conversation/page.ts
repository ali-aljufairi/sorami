const sdkUrl = "https://cdn.jsdelivr.net/npm/@vapi-ai/web@2.7.1/+esm"

export const callPage = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>
<script type="module">
const post = (message) => window.ReactNativeWebView.postMessage(JSON.stringify(message))
const fields = ["type", "stage", "status", "statusCode", "code", "message", "errorMsg", "errorDetail", "error", "reason"]
let Vapi, current

function plain(value, depth = 0) {
  if (value === null || ["string", "number", "boolean"].includes(typeof value)) return value
  if (typeof value !== "object" || depth > 4) return undefined
  if (Array.isArray(value)) return value.slice(0, 10).map((item) => plain(item, depth + 1))
  const copy = value instanceof Error ? { name: value.name, message: value.message || value.name } : {}
  for (const field of fields) if (field in value && copy[field] === undefined) copy[field] = plain(value[field], depth + 1)
  return copy
}

async function silence(client) {
  client.removeAllListeners()
  client.on("error", () => {})
  try { await client.stop() } catch {}
}

function stop() {
  const entry = current
  current = undefined
  if (entry) void silence(entry.client)
}

async function start({ call, key, assistant }) {
  stop()
  const entry = { client: new Vapi(key) }
  current = entry
  const { client } = entry
  const send = (type, data) => { if (current === entry) post({ type, call, ...data }) }
  const network = (status) => { if (typeof status === "string") send("network", { status: status.slice(0, 80) }) }
  const last = { partner: 0, learner: 0 }
  const level = (source) => (value) => {
    const now = Date.now()
    if (now - last[source] < 100 || !Number.isFinite(value)) return
    last[source] = now
    send("level", { source, value: Math.min(1, Math.max(0, value)) })
  }
  client.on("call-start", () => send("started"))
  client.on("call-end", () => send("ended"))
  client.on("error", (error) => send("error", { error: plain(error) }))
  client.on("speech-start", () => send("speech", { speaking: true }))
  client.on("speech-end", () => send("speech", { speaking: false }))
  client.on("volume-level", level("partner"))
  client.on("local-volume-level", level("learner"))
  client.on("network-connection", (event) => network(event?.event))
  client.on("message", (message) => {
    if (message?.type === "status-update") network(message.status)
    if (message?.type !== "transcript" || typeof message.transcript !== "string") return
    if (message.role !== "user" && message.role !== "assistant") return
    send("transcript", { role: message.role, text: message.transcript, final: message.transcriptType === "final" })
  })
  try {
    const result = await client.start(assistant)
    if (current !== entry) { if (result) await silence(client) }
    else if (result === null) send("failed")
  } catch (error) {
    send("error", { error: plain(error) })
  }
}

window.soramiCall = (command) => {
  if (command.type === "start") void start(command).catch(() => post({ type: "failed", call: command.call }))
  if (command.type === "stop") stop()
  if (command.type === "mute" && current) {
    try {
      current.client.setMuted(command.muted)
      post({ type: "muted", call: command.call, muted: current.client.isMuted() })
    } catch {}
  }
}

import("${sdkUrl}").then((module) => {
  Vapi = module.default?.default ?? module.default
  post({ type: typeof Vapi === "function" ? "ready" : "unavailable" })
}, () => post({ type: "unavailable" }))
</script></body></html>`
