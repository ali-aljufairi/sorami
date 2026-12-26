import { useEffect, useRef, useState, type ComponentRef } from "react"
import { AccessibilityInfo, ScrollView, useWindowDimensions, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useMutation } from "@tanstack/react-query"
import {
  ArrowRight,
  Check,
  Eraser,
  PencilLine,
  RefreshCw,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react-native"
import { useApiClient } from "@/hooks/use-api"
import { checkDrawing, ExportError, useInk, writingError, type WritingPrompt } from "@/hooks/use-drawing"
import { hasVisibleInk } from "@/lib/drawing/ink"
import { gutter, useTheme } from "@/lib/theme"
import { Button, Text } from "@/components/ui"
import { DrawingCanvas, type CanvasHandle } from "./canvas"
import { DrawingFeedback } from "./feedback"
import { DrawingPrompt } from "./prompt"

const square = { width: 720, height: 720 }
const page = { width: 960, height: 640 }

type Props = { prompt: WritingPrompt; active: boolean; loading: boolean; refresh: () => void }

export function Worksheet({ prompt, active, loading, refresh }: Props) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const client = useApiClient()
  const canvas = useRef<CanvasHandle>(null)
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const checking = useRef(false)
  const [blank, setBlank] = useState(false)
  const single = prompt.mode === "kanji"
  const image = single ? square : page
  const check = useMutation({
    mutationFn: async () => {
      const drawing = await canvas.current?.exportInk().catch(() => undefined)
      if (!drawing) throw new ExportError()
      return checkDrawing(client, prompt, drawing)
    },
    retry: false,
    gcTime: 0,
    networkMode: "always",
    onSettled: () => {
      checking.current = false
    },
  })
  const { data: result, error, isPending } = check
  const locked = isPending || loading
  const ink = useInk(() => {
    setBlank(false)
    if (result || error) check.reset()
  })
  const disabled = locked || ink.drawing
  const empty = !ink.strokes.length
  const problem = blank
    ? `The page is blank. Write the ${prompt.mode} first.`
    : error
      ? writingError(error, "Couldn’t check your writing. Your drawing is still here.")
      : ""

  const available = Math.min(window.width, 760) - gutter * 2 - 2
  const tall = Math.max(240, window.height * 0.45)
  const width = Math.floor(Math.min(available, single ? Math.min(368, tall) : tall * 1.5))

  useEffect(() => {
    if (!active || (!result && !problem)) return
    if (problem) AccessibilityInfo.announceForAccessibility(problem)
    const timer = setTimeout(() => scroll.current?.scrollToEnd(), 60)
    return () => clearTimeout(timer)
  }, [active, result, problem])

  function submit() {
    if (disabled || checking.current || result) return
    if (!hasVisibleInk(ink.strokes, image.width, image.height)) {
      setBlank(true)
      ink.setErase(false)
      return
    }
    setBlank(false)
    checking.current = true
    check.mutate()
  }

  const content = { width: "100%", maxWidth: 760, alignSelf: "center" } as const
  return (
    <>
      <ScrollView ref={scroll} scrollEnabled={!ink.drawing} contentContainerStyle={{ paddingBottom: 20 }}>
        <View style={content}>
          <DrawingPrompt prompt={prompt} paused={ink.drawing || !active} />
          <View style={{ paddingHorizontal: gutter, gap: 6 }}>
            <View style={{ alignItems: "flex-end" }}>
              <Button
                title={"New " + prompt.mode}
                icon={RefreshCw}
                variant="ghost"
                loading={loading}
                disabled={disabled}
                onPress={refresh}
              />
            </View>
            <DrawingCanvas
              ref={canvas}
              image={image}
              width={width}
              strokes={ink.strokes}
              erase={ink.erase}
              drawing={ink.drawing}
              disabled={locked}
              crossed={single}
              label={`Writing area for ${prompt.text}. Use your finger or pen.`}
              onBegin={ink.begin}
              onEnd={ink.end}
            />
            <View style={{ flexDirection: "row", justifyContent: "center", gap: 24 }}>
              <Button
                title="Undo"
                icon={Undo2}
                variant="ghost"
                disabled={disabled || empty}
                onPress={ink.undo}
              />
              <Button
                title={ink.erase ? "Draw" : "Erase"}
                icon={ink.erase ? PencilLine : Eraser}
                variant="ghost"
                disabled={disabled || empty}
                onPress={() => ink.setErase(!ink.erase)}
              />
              <Button
                title="Clear"
                icon={Trash2}
                variant="ghost"
                disabled={disabled || empty}
                onPress={ink.clear}
              />
            </View>
            {!!problem && <Text tone="destructive">{problem}</Text>}
            {result && <DrawingFeedback result={result} />}
          </View>
        </View>
      </ScrollView>
      <View
        style={{
          borderTopWidth: 1,
          borderColor: theme.border,
          paddingHorizontal: gutter,
          paddingTop: 12,
          paddingBottom: insets.bottom + 12,
        }}
      >
        <View style={[content, { flexDirection: "row", gap: 10 }]}>
          {result ? (
            <>
              <Button
                title="Try again"
                icon={RotateCcw}
                variant="outline"
                disabled={disabled}
                onPress={ink.clear}
              />
              <Button
                title={"Next " + prompt.mode}
                trailing={<ArrowRight size={19} color={theme.primaryForeground} />}
                loading={loading}
                disabled={disabled}
                style={{ flex: 1 }}
                onPress={refresh}
              />
            </>
          ) : (
            <Button
              title={isPending ? "Checking…" : error ? "Retry check" : "Check writing"}
              icon={Check}
              loading={isPending}
              disabled={disabled || empty}
              style={{ flex: 1 }}
              onPress={submit}
            />
          )}
        </View>
      </View>
    </>
  )
}
