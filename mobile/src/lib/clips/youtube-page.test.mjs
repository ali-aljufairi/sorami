import assert from "node:assert/strict"
import { test } from "node:test"
import { allowPlayerRequest, parseMessage, playerMessage, youtubePage } from "./youtube-page.ts"

const site = "https://sorami.example"
const source = { video: "dQw4w9WgXcQ", start: 61, end: 64, controls: false, title: "</script><b>" }

test("the moment page uses the privacy player between its two times", () => {
  const page = youtubePage({ ...source, autoplay: true }, site)
  const src = new URL(/"src":"([^"]+)"/.exec(page)[1])
  assert.equal(src.origin + src.pathname, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ")
  assert.deepEqual(
    ["start", "end", "origin", "playsinline", "enablejsapi", "autoplay", "controls"].map((key) =>
      src.searchParams.get(key),
    ),
    ["61", "64", site, "1", "1", "1", "0"],
  )
  assert.ok(!page.includes("</script><b>"))
  assert.equal(page.match(/<\/script>/g).length, 1)
})

test("only the page itself and the embed can load", () => {
  assert.ok(allowPlayerRequest(site + "/", true, site))
  assert.ok(allowPlayerRequest("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=1", false, site))
  for (const [url, top] of [
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", true],
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", undefined],
    ["https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ", true],
    ["https://sorami.example.evil.test/", true],
    ["intent://youtube.com/embed/x", undefined],
  ])
    assert.equal(allowPlayerRequest(url, top, site), false, url)
})

test("unknown page messages are dropped", () => {
  assert.deepEqual(parseMessage(playerMessage, '{"type":"ready"}'), { type: "ready" })
  for (const value of ["", "{", '{"type":"open"}', '{"type":"time","use":"start","seconds":-1}'])
    assert.equal(parseMessage(playerMessage, value), undefined)
})
