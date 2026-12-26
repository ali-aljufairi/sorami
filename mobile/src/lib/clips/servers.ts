import type { MediaLink } from "@/types/api"

export const pluginRepository =
  "https://github.com/ali-aljufairi/sorami/releases/download/jellyfin-plugin-repo/manifest.json"

export function syncStatus(link: MediaLink) {
  if (!link.last_sync_at) return "Not synced yet"
  const when = new Date(link.last_sync_at).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const where = link.media_origin ? " from " + link.media_origin.replace(/^https:\/\//, "") : ""
  return `${link.clips} ${link.clips === 1 ? "clip" : "clips"}, last synced ${when}${where}`
}
