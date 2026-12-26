import { useAuth } from "@clerk/expo"
import { Stack } from "expo-router"
import { DrawingPractice } from "@/components/drawing/practice"
import { GatedScreen } from "@/components/study-hub/gated-screen"

export default function DrawingSession() {
  const { userId } = useAuth()
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <GatedScreen title="Handwriting">
        {userId && <DrawingPractice key={userId} userId={userId} />}
      </GatedScreen>
    </>
  )
}
