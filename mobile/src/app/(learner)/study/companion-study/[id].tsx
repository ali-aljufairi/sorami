import { useLocalSearchParams } from "expo-router"
import { Conversation } from "@/components/conversation/conversation"

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <Conversation key={id} sessionId={id} />
}
