import { useRef, useState } from "react"
import { FlatList, Modal, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { File } from "expo-file-system"
import { FileText, X } from "lucide-react-native"
import { Button, Heading, IconButton, Row, Text } from "@/components/ui"
import { subtitleLines, type SubtitleLine } from "@/lib/clips/youtube"
import { gutter, useTheme } from "@/lib/theme"

const maxSize = 2 * 1024 * 1024

export function SubtitlePicker({ onSelect }: { onSelect: (line: SubtitleLine) => void }) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const [lines, setLines] = useState<SubtitleLine[]>([])
  const [open, setOpen] = useState(false)
  const [problem, setProblem] = useState("")
  const picking = useRef(false)

  async function pick() {
    if (picking.current) return
    picking.current = true
    setProblem("")
    try {
      const { result } = await File.pickFileAsync()
      if (!result) return
      if (result.size > maxSize || !/\.(vtt|srt)$/i.test(result.name)) {
        setProblem("Choose an SRT or VTT file up to 2 MB.")
        return
      }
      const found = subtitleLines(await result.text())
      setLines(found)
      if (found.length) setOpen(true)
      else setProblem("No timed Japanese lines found. Choose a UTF-8 SRT or VTT file.")
    } catch {
      setProblem("Couldn’t read that file.")
    } finally {
      picking.current = false
    }
  }

  return (
    <View style={{ gap: 8 }}>
      <Button
        title={lines.length ? "Choose another subtitle line" : "Choose a line from Japanese subtitles"}
        icon={FileText}
        variant="outline"
        onPress={() => (lines.length ? setOpen(true) : void pick())}
      />
      <Text size="sm" tone="mutedForeground">
        Use an SRT or VTT file you have permission to use. The file stays on this device. Only the line you
        save is sent to Sorami.
      </Text>
      {problem ? (
        <Text tone="destructive" accessibilityRole="alert">
          {problem}
        </Text>
      ) : null}
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View
          style={{
            flex: 1,
            backgroundColor: theme.background,
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: gutter, paddingRight: 6 }}>
            <Heading size="lg" style={{ flex: 1 }}>
              Choose a line
            </Heading>
            <IconButton icon={X} label="Close" onPress={() => setOpen(false)} />
          </View>
          <FlatList
            data={lines}
            keyExtractor={(line) => line.start + line.japanese}
            contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 24 }}
            ListHeaderComponent={
              <Button
                title="Choose another file"
                variant="ghost"
                style={{ alignSelf: "flex-start" }}
                onPress={() => {
                  setOpen(false)
                  setLines([])
                }}
              />
            }
            renderItem={({ item }) => (
              <Row
                ja
                title={item.japanese}
                detail={item.start + " to " + item.end}
                onPress={() => {
                  onSelect(item)
                  setOpen(false)
                }}
              />
            )}
          />
        </View>
      </Modal>
    </View>
  )
}
