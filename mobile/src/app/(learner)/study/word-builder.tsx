import { useAuth } from "@clerk/expo"
import { useStartWordBuilder } from "@/hooks/use-word-builder"
import { GatedScreen } from "@/components/study-hub/gated-screen"
import { WordBuilderGame } from "@/components/word-builder/game"
import { WordBuilderSetup } from "@/components/word-builder/setup"

export default function WordBuilderPage() {
  const { userId } = useAuth()
  return <GatedScreen title="Word Builder">{userId && <WordBuilder key={userId} />}</GatedScreen>
}

function WordBuilder() {
  const start = useStartWordBuilder()
  return start.data ? (
    <WordBuilderGame key={start.data.session_id} session={start.data} onComplete={start.reset} />
  ) : (
    <WordBuilderSetup
      onStart={(config) => start.mutate(config)}
      loading={start.isPending}
      failed={start.isError}
    />
  )
}
