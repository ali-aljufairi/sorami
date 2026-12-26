import { useRef, useState } from "react"
import { Pressable, ScrollView, View, type ScrollViewInstance, type TextInputInstance } from "react-native"
import { useRouter } from "expo-router"
import { History, Plus } from "lucide-react-native"
import { Composer } from "@/components/chat/composer"
import { PastChats } from "@/components/chat/history"
import { useDraft } from "@/components/chat/use-draft"
import { useFollow } from "@/components/chat/use-follow"
import { openWebLink } from "@/components/markdown"
import { LearnerMochi } from "@/components/mochi"
import { Button, IconButton, Screen, Text } from "@/components/ui"
import { coachPages, questionLimit } from "@/lib/coach"
import { siteUrl } from "@/lib/config"
import { newStudySessionPath } from "@/lib/study-session-path"
import { gutter } from "@/lib/theme"
import { TurnView } from "./turn"
import { useCoach } from "./use-coach"

const webPages: string[] = [coachPages.privacy[1], coachPages.terms[1], coachPages.business[1]]
const checkSentence = "Check my sentence: "

export function MochiChat({ owner, chatId }: { owner: string; chatId: string }) {
  const router = useRouter()
  const [draft, setDraft] = useDraft("coach-draft")
  const [browsing, setBrowsing] = useState(false)
  const field = useRef<TextInputInstance>(null)
  const { list, follow, handlers } = useFollow<ScrollViewInstance>()
  const coach = useCoach(owner, chatId, setDraft)
  const { turns, sending, history } = coach

  function ask(question: string) {
    if (!coach.send(question)) return false
    follow()
    return true
  }

  function open(href: string) {
    if (webPages.includes(href)) openWebLink(siteUrl + href)
    else router.push(href)
  }

  const suggestions = [
    { label: "Talk in Japanese", act: () => ask("Let’s talk in Japanese.") },
    {
      label: "Check my sentence",
      act: () => {
        if (!draft.startsWith(checkSentence)) setDraft(checkSentence + draft)
        field.current?.focus()
      },
    },
    { label: "What to study", act: () => ask("What should I study next?") },
  ]

  return (
    <Screen
      title="Mochi"
      scroll={false}
      padded={false}
      right={
        <>
          <IconButton
            icon={Plus}
            label="New chat"
            onPress={() => router.replace(newStudySessionPath("chat"))}
          />
          <IconButton icon={History} label="Past chats" onPress={() => setBrowsing(true)} />
        </>
      }
      footer={
        <View>
          {!!coach.warning && (
            <Text size="sm" tone="destructive" accessibilityRole="alert" accessibilityLiveRegion="polite">
              {coach.warning}
            </Text>
          )}
          {history === "failed" && (
            <Problem text="Couldn’t load this chat." label="Try again" onRetry={coach.reload} />
          )}
          {coach.saveFailed && !sending && (
            <Problem text="Couldn’t save this chat." label="Retry save" onRetry={coach.retrySave} />
          )}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 20 }}
          >
            {suggestions.map(({ label, act }) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityState={{ disabled: sending }}
                disabled={sending}
                onPress={act}
                style={{ minHeight: 48, justifyContent: "center", opacity: sending ? 0.5 : 1 }}
              >
                <Text size="sm" weight="medium" tone="primary">
                  {label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <Composer
            field={field}
            label="Message Mochi"
            placeholder="Message Mochi"
            maxLength={questionLimit}
            value={draft}
            onChange={setDraft}
            onSend={() => {
              if (ask(draft)) setDraft("")
            }}
            onStop={coach.stop}
            busy={sending}
          />
        </View>
      }
    >
      {turns.length ? (
        <ScrollView
          ref={list}
          {...handlers}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: gutter }}
        >
          {turns.map((turn, index) => (
            <TurnView
              key={index}
              turn={turn}
              onRetry={
                index === turns.length - 1
                  ? () => {
                      coach.retry(turn)
                      follow()
                    }
                  : undefined
              }
              onOpen={open}
            />
          ))}
        </ScrollView>
      ) : (
        history === "ready" && (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ flexGrow: 1, padding: gutter, alignItems: "center" }}
          >
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 14 }}>
              <LearnerMochi pose="hello" width={136} />
              <Text size="xl" weight="semibold" accessibilityRole="header" style={{ textAlign: "center" }}>
                What would you like to learn?
              </Text>
            </View>
            <Text size="sm" tone="mutedForeground" style={{ textAlign: "center" }}>
              Mochi uses OpenAI and can look up your progress and saved words.
            </Text>
          </ScrollView>
        )
      )}
      <PastChats
        open={browsing}
        onClose={() => setBrowsing(false)}
        sessionId={chatId}
        onVisit={(id) => router.replace("/study/chat/" + encodeURIComponent(id))}
      />
    </Screen>
  )
}

function Problem({ text, label, onRetry }: { text: string; label: string; onRetry: () => void }) {
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
    >
      <Text size="sm">{text}</Text>
      <Button title={label} variant="ghost" onPress={onRetry} />
    </View>
  )
}
