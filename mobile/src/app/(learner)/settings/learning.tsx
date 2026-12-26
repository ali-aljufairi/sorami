import { LearningForm } from "@/components/settings/learning-form"
import { Failed, Loading, Screen } from "@/components/ui"
import { useUserSettings } from "@/hooks/use-settings"

export default function Learning() {
  const { data, isError, refetch } = useUserSettings()
  if (data) return <LearningForm key={data.user_id} saved={data} />
  return (
    <Screen title="Learning">
      {isError ? (
        <Failed message="We couldn’t load your learning preferences." onRetry={() => void refetch()} />
      ) : (
        <Loading label="Loading preferences…" />
      )}
    </Screen>
  )
}
