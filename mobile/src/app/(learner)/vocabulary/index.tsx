import { useLocalSearchParams } from "expo-router"
import { VocabularyBrowser } from "@/components/library/vocabulary-browser"
import { parseVocabulary } from "@/lib/library/filters"
import { PARTS_OF_SPEECH } from "@/types/pos-enum"

export default function Vocabulary() {
  const params = useLocalSearchParams<Record<string, string | string[]>>()
  return <VocabularyBrowser key={JSON.stringify(params)} link={parseVocabulary(params, PARTS_OF_SPEECH)} />
}
