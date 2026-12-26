import { forwardFromMediaServer } from "@/lib/server/media-clips"

export function POST(request: Request) {
  return forwardFromMediaServer(request, "sync", 4 * 1024 * 1024)
}
