"use client"

import { use } from "react"
import { MochiChat } from "@/components/chat/mochi-chat"

export default function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  return <MochiChat chatId={use(params).id} />
}
