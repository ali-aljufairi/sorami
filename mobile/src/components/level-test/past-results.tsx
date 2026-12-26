import { View } from "react-native"
import { useRouter } from "expo-router"
import { Heading, Row } from "@/components/ui"
import type { LevelTestOverview } from "@/hooks/use-level-test"

export function PastResults({ results }: { results: LevelTestOverview["results"] }) {
  const router = useRouter()
  if (!results.length) return null
  return (
    <View>
      <Heading size="lg">Past results</Heading>
      {results.map(({ id, level, finished_at }) => (
        <Row
          key={id}
          title={level ? `N${level}` : "Basics"}
          detail={new Date(finished_at).toLocaleDateString(undefined, { dateStyle: "medium" })}
          onPress={() => router.push({ pathname: "/study/level-test", params: { result: String(id) } })}
        />
      ))}
    </View>
  )
}
