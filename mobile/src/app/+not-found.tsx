import { useRouter } from "expo-router"
import { Button, Message, Screen } from "@/components/ui"

export default function NotFound() {
  const router = useRouter()
  return (
    <Screen title="Sorami" back={false}>
      <Message title="Page not found">
        <Button title="Open free lessons" variant="sun" onPress={() => router.replace("/learn")} />
        <Button title="Go home" variant="ghost" onPress={() => router.replace("/")} />
      </Message>
    </Screen>
  )
}
