import "server-only"
import { readBody } from "@/lib/server/request-body"
import { mediaClipUrl } from "@/lib/server/service-url"

const LINK_TOKEN = /^Bearer smc_[A-Za-z0-9_-]{43}$/
const privateHeaders = { "Cache-Control": "private, no-store" }

export function linkToken(request: Request) {
  if (request.headers.has("origin")) return 403
  const token = request.headers.get("authorization") ?? ""
  return LINK_TOKEN.test(token) ? token : 401
}

export function transcriptionFail(status: number) {
  return Response.json({ error: "Clip transcription unavailable" }, { status, headers: privateHeaders })
}

// Only the link token goes to Go. The API rechecks consent, current access and
// the account's shared daily budget on each provider request.
export async function transcriptionPermit(request: Request, token: string, checkOnly = false) {
  const permit = await fetch(mediaClipUrl("transcription"), {
    method: checkOnly ? "GET" : "POST",
    headers: { Authorization: token },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
  })
  if (permit.status === 204) return null
  return transcriptionFail([401, 403, 429].includes(permit.status) ? permit.status : 503)
}

function fail(error: string, status: number) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } })
}

// Media servers running the Sorami plugin for Jellyfin sign in with a learner's
// link token, not a Clerk session, so these routes are public; the lang-portal
// API checks the token.
export async function forwardFromMediaServer(
  request: Request,
  action: "sync" | "shows",
  maxBytes: number,
): Promise<Response> {
  const token = linkToken(request)
  if (token === 403) return fail("Browser requests are not accepted", 403)
  if (token === 401) return fail("Invalid link token", 401)
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return fail(`Send the ${action === "sync" ? "clips" : "shows"} as JSON`, 415)
  }
  const body = await readBody(request, maxBytes)
  if (body instanceof Response) return body
  if (!body?.length) return fail(`Send the ${action === "sync" ? "clips" : "shows"} as JSON`, 400)

  let target: URL
  try {
    target = mediaClipUrl(action)
  } catch {
    return fail("Server configuration error", 500)
  }
  let response: Response
  try {
    response = await fetch(target, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      headers: { Authorization: String(token), "Content-Type": "application/json" },
      body: new Uint8Array(body),
    })
  } catch {
    return fail("Sorami is unavailable; try again later", 503)
  }
  const headers = new Headers({ "Cache-Control": "no-store", "Content-Type": "application/json" })
  const retry = response.headers.get("retry-after")
  if (retry && /^\d{1,4}$/.test(retry)) headers.set("Retry-After", retry)
  return new Response(await response.text(), { status: response.status, headers })
}
