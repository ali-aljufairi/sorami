import { useState } from "react"
import { View } from "react-native"
import { useRouter } from "expo-router"
import {
  BookOpenText,
  Folder,
  GraduationCap,
  Layers,
  Headphones,
  Library as LibraryIcon,
} from "lucide-react-native"
import { SavedMatches } from "@/components/library/saved-matches"
import { SearchField } from "@/components/library/search-field"
import { Row, Screen } from "@/components/ui"

const links = [
  { title: "Vocabulary", icon: LibraryIcon, href: "/vocabulary" },
  { title: "Grammar", icon: BookOpenText, href: "/grammar" },
  { title: "Groups", icon: Folder, href: "/groups" },
  { title: "Flashcards", icon: Layers, href: "/study/flashcards" },
  { title: "Courses", icon: GraduationCap, href: "/study/courses" },
  { title: "Free lessons", icon: Headphones, href: "/learn" },
] as const

export default function Library() {
  const router = useRouter()
  const [search, setSearch] = useState("")
  return (
    <Screen title="Library" back={false}>
      <View style={{ flexDirection: "row" }}>
        <SearchField
          label="Search Japanese or English"
          value={search}
          onChange={setSearch}
          onSubmit={(term) => {
            if (term.trim()) router.push({ pathname: "/vocabulary", params: { q: term.trim() } })
          }}
        />
      </View>
      {search.trim() ? (
        <SavedMatches search={search.trim()} />
      ) : (
        <View style={{ marginTop: 10 }}>
          {links.map(({ href, ...link }) => (
            <Row key={href} {...link} onPress={() => router.push(href)} />
          ))}
        </View>
      )}
    </Screen>
  )
}
