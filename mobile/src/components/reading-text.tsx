import { createContext, useContext, useMemo, type ReactNode } from "react"
import { View } from "react-native"
import { useAuth } from "@clerk/expo"
import { useQuery } from "@tanstack/react-query"
import * as z from "zod"
import type { ApiClient } from "@/lib/api-client"
import { useApiClient } from "@/hooks/use-api"
import { useUserSettings } from "@/hooks/use-settings"
import { usePreference } from "@/lib/preferences"
import { fonts, useTheme } from "@/lib/theme"
import { Text, textStyle, type AppTextProps } from "@/components/ui/text"

export const furiganaModes = z.enum(["advanced", "all", "off"])
export type FuriganaMode = z.infer<typeof furiganaModes>
export const furiganaOptions = [
  { value: "advanced", label: "Above my level" },
  { value: "all", label: "All words" },
  { value: "off", label: "Off" },
] as const
const span = z.object({
  start: z.int().nonnegative(),
  end: z.int().positive(),
  kana: z.string(),
  level: z.int().min(0).max(5),
})
const batch = z.array(z.array(span)).max(40)
export type ReadingSpan = z.infer<typeof span>

export function inlineReadings(value: unknown, count: number) {
  if (!Array.isArray(value) || value.length !== count) return
  const result = batch.safeParse(value)
  return result.success ? result.data : undefined
}

type Request = { text: string; resolve: (value: ReadingSpan[]) => void; reject: (reason: unknown) => void }

function readings(client: ApiClient) {
  let queue: Request[] = []
  let size = 0
  async function flush() {
    const rows = queue
    queue = []
    size = 0
    if (!rows.length) return
    try {
      const result = await client.post<{ lines: ReadingSpan[][] }>("/api/langportal/furigana", {
        lines: rows.map((row) => row.text),
      })
      if (result.lines.length !== rows.length) throw new Error("Incomplete readings")
      rows.forEach((row, i) => row.resolve(result.lines[i]))
    } catch (error) {
      rows.forEach((row) => row.reject(error))
    }
  }
  return (text: string) =>
    new Promise<ReadingSpan[]>((resolve, reject) => {
      if (queue.length >= 40 || size + text.length > 8000) void flush()
      if (!queue.length) setTimeout(() => void flush(), 0)
      size += text.length
      queue.push({ text, resolve, reject })
    })
}

type Value = {
  mode: FuriganaMode
  level: number
  userId: string
  get: (text: string) => Promise<ReadingSpan[]>
}
const Context = createContext<Value | null>(null)

export const useFuriganaMode = () => usePreference("furigana", furiganaModes, "advanced")

export function FuriganaProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth()
  const client = useApiClient()
  const level = useUserSettings().data?.current_jlpt_level || 5
  const [mode] = useFuriganaMode()
  const get = useMemo(() => readings(client), [client])
  const value = useMemo(() => (userId ? { userId, level, mode, get } : null), [userId, level, mode, get])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

const closing = "、。，．」』）】〉》！？ー…ぁぃぅぇぉっゃゅょァィゥェォッャュョ"
const pieces = new RegExp(`\\n|[\\u0020-\\u024f]+\\s*|.[${closing}]*`, "gsu")
const leading = new RegExp(`^[${closing}]+`)

type Segment = { text: string; kana?: string; offset: number }

export function readingSegments(text: string, spans: ReadingSpan[], mode: FuriganaMode, level: number) {
  const chars = Array.from(text)
  const segments: Segment[] = []
  let index = 0
  let offset = 0
  const plain = (value: string) => {
    const previous = segments.at(-1)
    const joined = previous && previous.text !== "\n" ? (value.match(leading)?.[0] ?? "") : ""
    if (previous) previous.text += joined
    offset += joined.length
    for (const piece of value.slice(joined.length).match(pieces) ?? []) {
      segments.push({ text: piece, offset })
      offset += piece.length
    }
  }
  for (const item of spans) {
    if (mode === "advanced" && item.level > 0 && item.level >= level) continue
    if (!item.kana || item.start < index || item.end <= item.start || item.end > chars.length) continue
    const rest = chars.slice(item.end, item.end + item.kana.length + 2).join("")
    if (rest.startsWith("（" + item.kana + "）") || rest.startsWith("(" + item.kana + ")")) continue
    plain(chars.slice(index, item.start).join(""))
    const base = chars.slice(item.start, item.end).join("")
    segments.push({ text: base, kana: item.kana, offset })
    offset += base.length
    index = item.end
  }
  if (!index) return
  plain(chars.slice(index).join(""))
  return segments
}

type Props = Omit<AppTextProps, "children" | "ja"> & {
  text: string
  spans?: ReadingSpan[]
  kana?: string
  kanaLevel?: number
  hidden?: boolean
  highlight?: (offset: number, length: number) => string | undefined
}

export function ReadingText({
  text,
  spans,
  kana,
  kanaLevel,
  hidden,
  highlight,
  center,
  style,
  ...props
}: Props) {
  const theme = useTheme()
  const context = useContext(Context)
  const active = !hidden && !!context && context.mode !== "off" && /\p{Script=Han}/u.test(text)
  const known =
    spans ??
    (kana && kana !== text
      ? [{ start: 0, end: Array.from(text).length, kana, level: kanaLevel ?? 0 }]
      : undefined)
  const { data } = useQuery({
    queryKey: ["furigana", context?.userId, text],
    queryFn: () => context!.get(text),
    enabled: active && !known && text.length <= 8000,
    retry: false,
    staleTime: Infinity,
    gcTime: 5 * 60_000,
  })
  const source = known ?? data
  const segments =
    active && source && context ? readingSegments(text, source, context.mode, context.level) : undefined
  if (!segments && !highlight) {
    return (
      <Text ja center={center} style={style} {...props}>
        {text}
      </Text>
    )
  }
  const base = textStyle(theme, { ...props, ja: true })
  const size = base.fontSize ?? 16
  const small = Math.max(10, Math.round(size * 0.5))
  const shown = segments ?? plainSegments(text)
  return (
    <View
      accessible
      accessibilityLabel={text}
      accessibilityLanguage="ja-JP"
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "flex-end",
        justifyContent: center ? "center" : "flex-start",
        rowGap: 4,
      }}
    >
      {shown.map((piece) =>
        piece.text === "\n" ? (
          <View key={piece.offset} style={{ width: "100%", height: 0 }} />
        ) : (
          <View key={piece.offset} style={{ alignItems: "center" }}>
            {segments && (
              <Text
                maxFontSizeMultiplier={1.3}
                numberOfLines={1}
                style={{
                  fontFamily: fonts.ja,
                  fontSize: small,
                  lineHeight: Math.round(small * 1.3),
                  color: theme.mutedForeground,
                }}
              >
                {piece.kana ?? " "}
              </Text>
            )}
            <Text
              {...props}
              ja
              style={[
                style,
                {
                  lineHeight: Math.round(size * 1.35),
                  backgroundColor: highlight?.(piece.offset, piece.text.length),
                },
              ]}
            >
              {piece.text}
            </Text>
          </View>
        ),
      )}
    </View>
  )
}

function plainSegments(text: string): Segment[] {
  let offset = 0
  return (text.match(pieces) ?? []).map((piece) => {
    const segment = { text: piece, offset }
    offset += piece.length
    return segment
  })
}
