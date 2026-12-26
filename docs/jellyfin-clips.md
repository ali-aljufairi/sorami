# Clips from Jellyfin

Sorami can quiz a learner on short clips cut from their own Jellyfin library. The clips
stay on the learner's server. Sorami stores subtitle lines, titles, timings and links.
A Jellyfin administrator chooses the libraries for one linked Sorami account per plugin installation.

## Flow

1. On `/study/clips` the learner links a media server. Sorami stores a `media_links`
   row with the SHA-256 of a random `smc_` token and shows the token once. A learner can
   link up to five servers and remove one at any time, which also removes its clips and
   their quiz progress.
2. The [Jellyfin plugin](../integrations/jellyfin/README.md) reads selected libraries for Japanese subtitles or optional speech, cuts short MP4 clips and posters with Jellyfin's ffmpeg, and
   serves them from `/Sorami/Clips/` on that server.
3. The plugin posts the clip list to the public route `POST /api/media-clips/sync` with
   the token as a bearer token. The Next.js route forwards it to the API's
   `POST /api/internal/media-clips/sync`, which resolves the token to the link and the
   learner. With `complete: true`, that link's clips missing from the list are removed.
4. The learner can identify a spoken line, fill a gap,
   or choose its meaning. Answers feed the usual spaced repetition progress as
   `clip_question` items.

## Choosing shows

Before each pass the plugin posts its eligible shows to `POST /api/media-clips/shows`
with the link token. Sorami stores the Jellyfin id, title and episode count in
`media_shows` and answers with the ids the learner chose and whether cloud
transcription is on. A show that already has clips starts chosen. Others start off.
Shows missing from a later list are removed.

The learner reads the list with `GET /api/langportal/clips/shows` and changes a show
with `PUT /api/langportal/clips/shows/:link/:show`. Turning a show off hides its clips
straight away and stops new ones. The plugin keeps the finished clips, so turning the
show on again restores them. Clips carry a `show_id`. Clips from plugin versions before
0.2.0 have none and stay visible.

**Hide this clip** calls `PUT /api/langportal/clips/:id/hidden`. Later syncs leave the
clip hidden. The `hidden_clips` view covers both cases and `quiz_clips` excludes them.

## Playback from a private network

Only opt-in cloud transcription sends audio samples to Sorami. Only the learner’s browser needs a route
to the private Jellyfin HTTPS address. The API never connects to that address.
Open **Study → Clips** from a device on the home network or VPN.

A quiz stores a clip ID. When the learner opens a question or expands a replay,
the browser requests `GET /api/langportal/clips/:id/playback`. The Clerk-protected
API checks the learner owns both the clip and the link and returns separate
five-minute URLs for video and poster. Closing a replay unmounts the player.
**Retry clip** requests fresh URLs without restarting the quiz.

The plugin and API calculate HMAC-SHA256 over the UTF-8 string
`sorami-playback-v1\n<filename>\n<unix-expiry-seconds>` with the 32-byte SHA-256
digest of the link token as key. Treat the digest as secret. The plugin checks
the signature and expiry on every GET and HEAD before accessing files.
Unsigned requests return 404. Keep signed links and query strings out of proxy
logs. Unlinking stops new links. Already issued links work until they expire
unless the plugin token changes.

## Rollout

Apply [media clips](../lang-portal/internal/database/migrations/00045_media_clips.sql) and
[transcription](../lang-portal/internal/database/migrations/00046_clip_transcription.sql)
in order before updating the API, frontend and plugin. Both are additive on schema
41. Apply migrations from main. Account for the higher Goose version if earlier
unpublished migrations are introduced later.
Keep `/api/internal/*` private. Allow sync bodies up to 4 MiB at the frontend
ingress. The plugin release is a separate manual action.

Migration [00059](../lang-portal/internal/database/migrations/00059_media_shows.sql) adds
shows and hidden clips. Deploy it with the API and frontend before plugin 0.2.0.

## Speech transcription

Both destinations accept at most 30 seconds of mono 16 kHz signed little-endian
16-bit PCM per request. Audio is piped from ffmpeg to memory without file metadata.
They return timed Japanese segments. The plugin checks bounds, restores absolute
episode timestamps, filters unusable lines and reuses the clip picker. Generated
lines carry a `transcribed` label. English meanings require a matching English track.

**Private** uses the [loopback service](../integrations/jellyfin/transcription/README.md)
and a separate local key. The local model receives no Sorami credentials.

**Sorami Cloud** starts disabled. The signed-in owner grants access with
`PUT /api/langportal/clips/links/:id/transcription` and can revoke it with DELETE
even after their plan lapses. The plugin must be set to **Automatic** or **Always Sorami Cloud**.
For each sample the plugin sends HEAD to `/api/media-clips/transcribe` and requires
a 204. POST sends the audio as `application/octet-stream`. Both calls require a link
token and reject browser origins. Next.js calls Go at
`/api/internal/media-clips/transcription` with only that token.
Go verifies consent and paid access for the linked owner on both calls.
POST atomically reserves one of 300 requests per learner per UTC day across all
links. An attempted provider call counts even if the provider fails.

Next.js packages PCM as WAV and calls [Groq speech to text](https://console.groq.com/docs/speech-to-text)
with the existing server-side `GROQ_API_KEY`. It asks two models. Each returned segment
carries the second model's nearby text as `alternative`.

The plugin then posts one episode's chosen lines, their alternatives and any matching
English subtitles to `/api/media-clips/check`. This counts as one more request. GPT-6
Luna compares them and returns the line to teach, or null to leave it out.
Confirmed lines sync with `checked: true` and go straight into quizzes. A learner's own
correction still wins while the source text and timing stay the same. In a trial on 40
Dragon Ball lines with known subtitles, the Groq model used before Luna
kept 28, and about five of those still had a wrong or extra word. Lines from the private service are never marked as checked and wait
for the learner in **Check transcripts**. Sorami stores selected lines and a
usage counter. Keep tokens, audio and provider responses out of logs. See
[Groq data controls](https://console.groq.com/docs/your-data) and
[OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data) for provider retention.

## Rules

- The sync routes accept only a link token, never a browser session, and reject any
  request with an `Origin` header.
- Each sync names a `media_origin` (an https origin). Each clip and poster must use that origin and its matching
  `/Sorami/Clips/<id>.mp4` or `.jpg` path without a query string or fragment. Clips play straight from the learner's server, so the content security
  policy allows `https:` for media and images.
- One link syncs at most once every 10 seconds (429 with `Retry-After`), and keeps at
  most 3,000 clips (413).
- Playback requires no additional Sorami environment variables.

## Sync payload

```json
{
  "source": "jellyfin",
  "complete": true,
  "media_origin": "https://jellyfin.example.net",
  "clips": [
    {
      "external_id": "3f9a0c1d2e4b5a690c1d2e4b",
      "source_item_id": "a1b2c3",
      "series": "Detective Conan",
      "title": "The Case of …",
      "season": 34,
      "episode": 8,
      "start_ms": 61200,
      "end_ms": 64100,
      "japanese": "怪盗キッドが現れた。",
      "english": "Kaito Kid has appeared.",
      "media_url": "https://jellyfin.example.net/Sorami/Clips/3f9a0c1d2e4b5a690c1d2e4b.mp4",
      "poster_url": "https://jellyfin.example.net/Sorami/Clips/3f9a0c1d2e4b5a690c1d2e4b.jpg"
    }
  ]
}
```

Limits: 3,000 clips per sync, clips up to 30 seconds, series and title up to 200
characters, Japanese line up to 300, English line up to 500, ids are 16 to 64 lowercase
hex characters. Text fields may not contain `<` or `>`.

## YouTube moments

Learners can also save a moment from any YouTube video on the clips page: a link, a start
and end time (half a second to 30 seconds apart), the Japanese line they hear and an
optional English meaning and collection name. Sorami stores only those details; the quiz
plays the moment in YouTube's privacy-enhanced player (`www.youtube-nocookie.com/embed`),
so nothing is downloaded or copied. Each learner can save up to 500 moments.

- API: `GET`, `POST /api/langportal/clips/moments` and `DELETE /api/langportal/clips/moments/:id`.
- Moments live in `media_clips` with `source = 'youtube'` and no link, so removing or
  syncing a Jellyfin server never touches them.
- The CSP allows `https://www.youtube-nocookie.com` in `frame-src` and nothing else new.

**Make clips** posts the video id and a start time to `POST /api/youtube-clips`. This needs
paid access and `GEMINI_API_KEY`. Google Gemini reads five minutes of the public video and
returns timed Japanese lines with English meanings. Sorami saves up to ten confident lines
that don't overlap saved moments. The next request continues from the following five
minutes. If it is unavailable, learners can still choose a line by hand.

## Other sources

- YouTube subtitles: the Data API gives caption tracks only to the video's owner, so Sorami
  cannot pull subtitles for other people's videos. Learners use **Make clips** or type the line
  instead, and videos downloaded into Jellyfin with their subtitles work through the
  plugin like any other item.
- Netflix: its terms forbid scraping and extracting content, and streams are DRM
  protected, so there is no automatic integration.
