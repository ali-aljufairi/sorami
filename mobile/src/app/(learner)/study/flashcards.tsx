import { View } from "react-native"
import { useRouter } from "expo-router"
import { PlanGate } from "@/components/plan-gate"
import { Button, Screen } from "@/components/ui"
import { SubjectRow } from "@/components/practice/subject-row"

const paths = [
  { href: "/study/words", japanese: "言葉", title: "Vocabulary" },
  { href: "/study/kanji", japanese: "漢字", title: "Kanji" },
] as const

export default function Flashcards() {
  const router = useRouter()
  return (
    <Screen title="Flashcards">
      <PlanGate feature="Flashcards">
        {paths.map(({ href, ...row }) => (
          <SubjectRow key={href} {...row} onPress={() => router.push(href)} />
        ))}
        <View style={{ alignItems: "flex-start", marginTop: 16 }}>
          <Button variant="ghost" title="Review due cards" onPress={() => router.push("/srs-review")} />
        </View>
      </PlanGate>
    </Screen>
  )
}
