import { memo, useMemo } from "react"
import { ScrollView, View } from "react-native"
import { openBrowserAsync } from "expo-web-browser"
import { Heading, Text, type AppTextProps } from "@/components/ui/text"
import { toast } from "@/components/ui/toast"
import { parseMarkdown, plainText, splitJapanese, type Block, type Span } from "@/lib/chat/markdown"
import { useTheme } from "@/lib/theme"

type Look = Pick<AppTextProps, "size" | "weight" | "tone">

export function openWebLink(url: string) {
  openBrowserAsync(url).catch(() => toast("Couldn’t open that link.", { error: true }))
}

function Runs({ text, ...look }: Look & { text: string }) {
  return splitJapanese(text).map((part, index) => (
    <Text key={index} {...look} ja={part.ja}>
      {part.text}
    </Text>
  ))
}

export const MixedText = memo(function MixedText({ text, ...props }: AppTextProps & { text: string }) {
  const { size, weight, tone } = props
  return (
    <Text selectable {...props}>
      <Runs text={text} size={size} weight={weight} tone={tone} />
    </Text>
  )
})

function Spans({ spans, ...look }: Look & { spans: Span[] }) {
  const theme = useTheme()
  return spans.map((span, index) => (
    <Text
      key={index}
      {...look}
      accessibilityRole={span.href ? "link" : undefined}
      onPress={span.href ? () => openWebLink(span.href!) : undefined}
      style={{
        fontStyle: span.italic ? "italic" : undefined,
        backgroundColor: span.code ? theme.muted : undefined,
        textDecorationLine: span.href ? "underline" : span.strike ? "line-through" : undefined,
      }}
    >
      <Runs
        text={span.text}
        size={look.size}
        weight={span.bold ? "bold" : look.weight}
        tone={span.href ? "primary" : look.tone}
      />
    </Text>
  ))
}

function List({ block }: { block: Extract<Block, { type: "list" }> }) {
  return (
    <View style={{ gap: 6 }}>
      {block.items.map((item, index) => (
        <View key={index} style={{ flexDirection: "row", gap: 8 }}>
          <Text tone="primary" weight="semibold" style={{ minWidth: block.start === undefined ? 12 : 22 }}>
            {block.start === undefined ? "•" : block.start + index + "."}
          </Text>
          <View style={{ flex: 1, gap: 6 }}>
            <Blocks blocks={item} />
          </View>
        </View>
      ))}
    </View>
  )
}

function columnWidth(cells: Span[][]) {
  const widest = Math.max(
    ...cells.map((cell) =>
      Math.max(
        ...plainText(cell)
          .split("\n")
          .map((line) =>
            splitJapanese(line).reduce((sum, part) => sum + part.text.length * (part.ja ? 15 : 8), 0),
          ),
      ),
    ),
  )
  return Math.min(230, Math.max(84, widest + 28))
}

function Table({ block }: { block: Extract<Block, { type: "table" }> }) {
  const theme = useTheme()
  const rows = [block.header, ...block.rows]
  const widths = block.header.map((_, column) => columnWidth(rows.map((row) => row[column])))
  return (
    <ScrollView horizontal accessibilityLabel="Table">
      <View>
        {rows.map((row, index) => (
          <View
            key={index}
            style={{ flexDirection: "row", backgroundColor: index ? undefined : theme.muted }}
          >
            {row.map((cell, column) => (
              <View
                key={column}
                style={{
                  width: widths[column],
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderBottomWidth: 1,
                  borderColor: theme.border,
                }}
              >
                <Text size="sm" selectable>
                  <Spans spans={cell} size="sm" weight={index ? undefined : "semibold"} />
                </Text>
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  )
}

function Blocks({ blocks }: { blocks: Block[] }) {
  const theme = useTheme()
  return blocks.map((block, index) => {
    switch (block.type) {
      case "heading": {
        const size = block.level === 1 ? 22 : block.level === 2 ? 20 : block.level === 3 ? 18 : 16
        return (
          <Heading key={index} size={size} selectable style={{ marginTop: index ? 6 : 0 }}>
            <Spans spans={block.spans} size={size} weight="bold" />
          </Heading>
        )
      }
      case "paragraph":
        return (
          <Text key={index} selectable>
            <Spans spans={block.spans} />
          </Text>
        )
      case "list":
        return <List key={index} block={block} />
      case "quote":
        return (
          <View key={index} style={{ backgroundColor: theme.muted, padding: 12, gap: 8 }}>
            <Blocks blocks={block.blocks} />
          </View>
        )
      case "code":
        return (
          <ScrollView key={index} horizontal style={{ backgroundColor: theme.muted }}>
            <Text selectable size="sm" style={{ padding: 12 }}>
              <Runs text={block.text} size="sm" />
            </Text>
          </ScrollView>
        )
      case "table":
        return <Table key={index} block={block} />
      case "rule":
        return <View key={index} style={{ height: 1, backgroundColor: theme.border }} />
    }
  })
}

export const Markdown = memo(function Markdown({ children }: { children: string }) {
  const blocks = useMemo(() => parseMarkdown(children), [children])
  return (
    <View style={{ gap: 12 }}>
      <Blocks blocks={blocks} />
    </View>
  )
})
