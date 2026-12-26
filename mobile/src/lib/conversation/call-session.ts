import type { CallCommand, CallEvent } from "./bridge"

type CallStatus = "idle" | "connecting" | "active" | "speaking" | "listening" | "finishing" | "ended"
export type TranscriptMessage = { id: string; role: "user" | "assistant"; text: string; partial: boolean }
type SaveStatus = "none" | "saving" | "saved" | "failed" | "refused"
type SavedCall = {
  session_id: string
  assistant_id: string
  user_transcript: string
  assistant_transcript: string
  duration_seconds: number
  started_at: string
  ended_at: string
}
export type CallState = {
  status: CallStatus
  startedAt: number | null
  seconds: number
  attempts: number
  messages: TranscriptMessage[]
  muted: boolean
  error: string | null
  notice: string | null
  save: SaveStatus
}
type Usage = { month_year: string; session_count: number }
type CallDependencies = {
  sessionId: string
  key: string
  send: (command: CallCommand) => void
  checkLimit: () => Promise<{ can_start: boolean; plan: string }>
  usage: () => Promise<Usage>
  microphone: () => Promise<"granted" | "denied" | "unavailable">
  save: (call: SavedCall) => Promise<unknown>
  recoverable: (error: unknown) => boolean
  onSaved: () => void
}

export const maxReconnects = 3
const initialCall: CallState = {
  status: "idle",
  startedAt: null,
  seconds: 0,
  attempts: 0,
  messages: [],
  muted: false,
  error: null,
  notice: null,
  save: "none",
}
const setupErrors = new Set(["audio-processing-setup-error", "audio-processor-recovery-error"])
const statusOf = (error: unknown) =>
  error && typeof error === "object" && "status" in error && typeof error.status === "number"
    ? error.status
    : undefined

export class CallSession {
  state = initialCall
  level = 0
  private readonly deps: CallDependencies
  private readonly listeners = new Set<() => void>()
  private run = 0
  private call = 0
  private running = false
  private linked = false
  private speaking = false
  private nextId = 0
  private retry: ReturnType<typeof setTimeout> | undefined
  private baseline: Usage | undefined
  private result: SavedCall | undefined
  private uncertain = false
  private assistant = ""

  constructor(deps: CallDependencies) {
    this.deps = deps
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private emit() {
    for (const listener of this.listeners) listener()
  }

  private set(change: Partial<CallState>) {
    this.state = { ...this.state, ...change }
    this.emit()
  }

  private setLevel(value: number) {
    this.level = value
    this.emit()
  }

  async start(assistant: string) {
    if (this.running || this.state.status !== "idle") return
    const run = ++this.run
    const current = () => this.running && this.run === run
    this.running = true
    this.baseline = undefined
    this.set({ ...initialCall, status: "connecting" })
    this.setLevel(0)
    this.assistant = assistant
    const counting = this.deps.usage().catch(() => undefined)
    try {
      const limit = await this.deps.checkLimit()
      if (!current()) return
      if (!limit.can_start)
        return this.failStart(
          limit.plan === "basic"
            ? "You’ve used all your calls this month. Upgrade to Pro for unlimited calls."
            : "Conversation requires a Basic or Pro plan.",
        )
    } catch {
      if (current())
        this.failStart("Couldn’t check your call allowance. Check your connection and try again.")
      return
    }
    const access = await this.deps.microphone().catch(() => "unavailable" as const)
    if (!current()) return
    if (access !== "granted")
      return this.failStart(
        access === "denied"
          ? "Allow microphone access for Sorami in your device settings, then start the call again."
          : "Couldn’t access the microphone. Close other apps using it and try again.",
      )
    this.baseline = await counting
    if (current()) this.connect()
  }

  private connect() {
    this.call++
    this.linked = true
    this.speaking = false
    this.deps.send({ type: "start", call: this.call, key: this.deps.key, assistant: this.assistant })
  }

  private disconnect() {
    clearTimeout(this.retry)
    if (this.linked) this.deps.send({ type: "stop" })
    this.linked = false
    this.speaking = false
    this.setLevel(0)
  }

  private failStart(error: string) {
    if (!this.running) return
    this.running = false
    this.disconnect()
    this.set({ ...initialCall, error })
  }

  private reconnect() {
    if (!this.running) return
    this.disconnect()
    const attempts = this.state.attempts + 1
    if (attempts > maxReconnects) {
      void this.end("Connection lost. We couldn’t reconnect to your partner.")
      return
    }
    this.set({ attempts, status: "connecting" })
    this.retry = setTimeout(() => {
      if (this.running) this.connect()
    }, attempts * 1000)
  }

  handle(event: CallEvent) {
    if (!("call" in event) || event.call !== this.call || !this.linked || !this.running) return
    const started = this.state.startedAt !== null
    switch (event.type) {
      case "started":
        return this.connected()
      case "failed":
        if (started) this.reconnect()
        else this.failStart("Couldn’t connect to your partner. Please try again.")
        return
      case "ended":
        if (started) void this.end()
        else this.failStart("The call ended before it connected. Please try again.")
        return
      case "error":
        return this.handleError(event.error, started)
      case "speech":
        this.speaking = event.speaking
        if (started && !this.state.attempts) this.set({ status: event.speaking ? "speaking" : "listening" })
        return
      case "level":
        if (this.speaking === (event.source === "partner")) this.setLevel(event.value)
        return
      case "network":
        if (event.status === "failed" || event.status === "disconnected") {
          if (started) this.reconnect()
          else this.failStart("The connection was interrupted. Please try again.")
        } else if (event.status === "connected" && started && this.state.attempts) this.connected()
        return
      case "muted":
        return this.set({ muted: event.muted })
      case "transcript":
        return this.addMessage(event)
    }
  }

  private connected() {
    this.set({ startedAt: this.state.startedAt ?? Date.now(), attempts: 0, status: "active" })
    if (this.state.muted) this.setMuted(true)
  }

  private handleError(error: unknown, started: boolean) {
    const type = error && typeof error === "object" && "type" in error ? error.type : undefined
    if (typeof type === "string" && setupErrors.has(type)) return
    if (!started) this.failStart("Couldn’t connect to your partner. Check your connection and try again.")
    else if (this.deps.recoverable(error)) this.reconnect()
    else void this.end("The voice call ended unexpectedly.")
  }

  private addMessage({ role, text, final }: Extract<CallEvent, { type: "transcript" }>) {
    if (!text.trim()) return
    const messages = [...this.state.messages]
    const index = messages.findIndex((item) => item.role === role && item.partial)
    const next = { id: messages[index]?.id ?? String(++this.nextId), role, text, partial: !final }
    if (index < 0) messages.push(next)
    else messages[index] = next
    this.set({ messages })
  }

  setMuted(muted: boolean) {
    if (this.running && this.linked) this.deps.send({ type: "mute", call: this.call, muted })
  }

  async end(notice: string | null = null) {
    if (!this.running) return
    this.running = false
    this.disconnect()
    const { startedAt, messages } = this.state
    if (startedAt === null) return this.set({ ...initialCall, error: notice })
    const ended = Date.now()
    const transcript = (role: TranscriptMessage["role"]) =>
      messages
        .filter((message) => !message.partial && message.role === role)
        .map((message) => message.text)
        .join(" ")
    const seconds = Math.max(0, Math.floor((ended - startedAt) / 1000))
    this.result = {
      session_id: this.deps.sessionId,
      assistant_id: this.assistant,
      user_transcript: transcript("user"),
      assistant_transcript: transcript("assistant"),
      duration_seconds: seconds,
      started_at: new Date(startedAt).toISOString(),
      ended_at: new Date(ended).toISOString(),
    }
    this.set({ status: "finishing", attempts: 0, seconds, notice })
    await this.save()
    this.set({ status: "ended" })
  }

  async save() {
    if (!this.result || this.state.save === "saving" || this.state.save === "saved") return
    this.set({ save: "saving" })
    try {
      if (!(this.uncertain && (await this.alreadyCounted()))) {
        this.uncertain = false
        await this.deps.save(this.result)
      }
      this.set({ save: "saved" })
      this.deps.onSaved()
    } catch (error) {
      const status = statusOf(error)
      if (status === undefined || status >= 500) this.uncertain = true
      this.set({ save: status === 400 || status === 403 ? "refused" : "failed" })
    }
  }

  private async alreadyCounted() {
    if (!this.baseline) return false
    const usage = await this.deps.usage()
    return usage.month_year === this.baseline.month_year && usage.session_count > this.baseline.session_count
  }

  lost() {
    if (!this.linked) return
    if (this.state.startedAt === null) this.failStart("Couldn’t keep the call open. Please try again.")
    else void this.end("The voice call ended unexpectedly.")
  }

  leave() {
    if (this.linked || this.state.attempts) void this.end("The call ended when you left Sorami.")
  }
}
