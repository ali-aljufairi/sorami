import { useAuth } from "@clerk/expo"
import { useLocalSearchParams } from "expo-router"
import { SpeechStudy } from "@/components/speech/speech-study"
import { GatedScreen } from "@/components/study-hub/gated-screen"

export default function SpeechSession() {
  const { userId } = useAuth()
  const { id } = useLocalSearchParams<{ id: string }>()
  return (
    <GatedScreen title="Speak and describe">
      {userId && <SpeechStudy key={`${userId}-${id}`} sessionId={id} />}
    </GatedScreen>
  )
}
