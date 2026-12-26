import { useLocalSearchParams } from "expo-router"
import { ClipSession } from "@/components/clips/clip-session"

export default function Clips() {
  const { review } = useLocalSearchParams<{ review?: string }>()
  return <ClipSession key={review ?? "all"} />
}
