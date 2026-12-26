import { forwardFromMediaServer } from "@/lib/server/media-clips"

export function POST(request: Request) {
  return forwardFromMediaServer(request, "shows", 1024 * 1024)
}
