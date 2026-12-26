import * as z from "zod"

export type PlayerSource = {
  video: string
  start: number
  end?: number
  autoplay?: boolean
  controls: boolean
  title: string
}

export const playerMessage = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("failed") }),
  z.object({ type: z.literal("state"), state: z.enum(["playing", "paused", "ended", "waiting"]) }),
  z.object({
    type: z.literal("time"),
    use: z.enum(["recent", "start", "end"]),
    seconds: z.number().nonnegative(),
  }),
])
type PlayerMessage = z.infer<typeof playerMessage>
export type TimeUse = Extract<PlayerMessage, { type: "time" }>["use"]
type PlayerCommand = { type: "play" | "pause" } | { type: "time"; use: TimeUse }

export function parseMessage<T>(schema: z.ZodType<T>, data: string): T | undefined {
  try {
    return schema.safeParse(JSON.parse(data)).data
  } catch {
    return
  }
}

export const inline = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c")

export const runCommand = (command: PlayerCommand) =>
  `window.soramiPlayer && window.soramiPlayer(${inline(command)}); true;`

const frameHosts = new Set([
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
  "www.youtube.com",
  "youtube.com",
])

export function allowPlayerRequest(url: string, topFrame: boolean | undefined, site: string) {
  if (url === "about:blank" || url.replace(/\/+$/, "") === site) return true
  if (topFrame) return false
  try {
    const target = new URL(url)
    return (
      target.protocol === "https:" && frameHosts.has(target.hostname) && target.pathname.startsWith("/embed/")
    )
  } catch {
    return false
  }
}

export function youtubePage(source: PlayerSource, origin: string) {
  const query = new URLSearchParams({
    enablejsapi: "1",
    origin,
    playsinline: "1",
    rel: "0",
    start: String(source.start),
  })
  if (source.end !== undefined) query.set("end", String(source.end))
  if (source.autoplay) query.set("autoplay", "1")
  if (!source.controls) {
    query.set("controls", "0")
    query.set("disablekb", "1")
    query.set("fs", "0")
  }
  const config = {
    src: "https://www.youtube-nocookie.com/embed/" + source.video + "?" + query,
    title: source.title,
    video: source.video,
    start: source.start,
    end: source.end,
  }
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{display:block;border:0;width:100%;height:100%}</style>
</head><body><script>
(function () {
  var config = ${inline(config)}
  var post = function (message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)) }
  var player, ready = false
  var states = { 0: "ended", 1: "playing", 2: "paused" }
  var timer = setTimeout(function () { post({ type: "failed" }) }, 20000)
  var fail = function () { clearTimeout(timer); post({ type: "failed" }) }
  var frame = document.createElement("iframe")
  frame.title = config.title
  frame.referrerPolicy = "strict-origin-when-cross-origin"
  frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"
  frame.allowFullscreen = true
  frame.src = config.src
  document.body.appendChild(frame)
  window.soramiPlayer = function (command) {
    if (!ready) return
    if (command.type === "play") player.playVideo()
    if (command.type === "pause") player.pauseVideo()
    if (command.type === "time") post({ type: "time", use: command.use, seconds: player.getCurrentTime() || 0 })
  }
  window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player(frame, { events: {
      onReady: function () { clearTimeout(timer); ready = true; post({ type: "ready" }) },
      onError: fail,
      onStateChange: function (event) {
        post({ type: "state", state: states[event.data] || "waiting" })
        if (event.data === 0 && config.end !== undefined)
          player.cueVideoById({ videoId: config.video, startSeconds: config.start, endSeconds: config.end })
      }
    } })
  }
  var script = document.createElement("script")
  script.src = "https://www.youtube.com/iframe_api"
  script.onerror = fail
  document.head.appendChild(script)
})()
</script></body></html>`
}
