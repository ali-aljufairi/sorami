import { useState } from "react"
import { View } from "react-native"
import { useRouter } from "expo-router"
import { useAdjustProgress } from "@/hooks/use-dashboard"
import { ApiError } from "@/lib/api-client"
import { dailyReviewGoal, isCount } from "@/lib/dashboard-data"
import { Button, Field, Facts, Heading, Progress, toast } from "@/components/ui"

type Props = { target?: number; day?: string; recorded?: number; count?: number; streak?: number }

export function DailyGoal({ target, day, recorded, count, streak }: Props) {
  const router = useRouter()
  const completed = count ?? recorded
  return (
    <View style={{ paddingTop: 20, gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Heading size="lg" style={{ flex: 1 }}>
          Daily review goal
        </Heading>
        <Button
          title={target ? "Edit goal" : "Set goal"}
          variant="ghost"
          onPress={() => router.push("/onboarding")}
        />
      </View>
      {!!target && completed !== undefined && (
        <Progress value={completed} max={target} label="Reviews toward today’s goal" />
      )}
      <Facts
        tone="mutedForeground"
        items={[
          !!target && dailyReviewGoal(target, completed),
          count !== undefined && count !== recorded && "Adjusted",
          !!streak && `${streak.toLocaleString("en")}-day streak`,
        ]}
      />
      {day && isCount(recorded) && isCount(count) && (
        <AdjustCount key={`${day}/${recorded}`} day={day} recorded={recorded} count={count} />
      )}
    </View>
  )
}

function AdjustCount({ day, recorded, count }: { day: string; recorded: number; count: number }) {
  const [draft, setDraft] = useState<string | null>(null)
  const save = useAdjustProgress()
  if (draft === null) {
    return (
      <Button
        title="Adjust today’s count"
        variant="ghost"
        style={{ alignSelf: "flex-start" }}
        onPress={() => {
          save.reset()
          setDraft(String(count))
        }}
      />
    )
  }
  const valid = /^\d{1,5}$/.test(draft)
  const conflict = save.error instanceof ApiError && save.error.status === 409
  const error = conflict
    ? "Your reviews changed. Cancel and check today’s count."
    : save.isError
      ? "Couldn’t save the count. Please try again."
      : valid
        ? undefined
        : "Enter a review count from 0 to 99,999."
  return (
    <View style={{ gap: 12, paddingBottom: 8 }}>
      <Field
        label="Reviews today"
        value={draft}
        onChangeText={(value) => {
          save.reset()
          setDraft(value)
        }}
        keyboardType="number-pad"
        maxLength={5}
        editable={!save.isPending}
        error={error}
      />
      <Button
        title={`Use recorded count (${recorded.toLocaleString("en")})`}
        variant="ghost"
        disabled={save.isPending}
        style={{ alignSelf: "flex-start" }}
        onPress={() => setDraft(String(recorded))}
      />
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Button
          title="Cancel"
          variant="ghost"
          disabled={save.isPending}
          style={{ flex: 1 }}
          onPress={() => setDraft(null)}
        />
        <Button
          title="Save count"
          variant="outline"
          disabled={!valid}
          loading={save.isPending}
          style={{ flex: 1 }}
          onPress={() =>
            save.mutate(
              { day, recorded, count: Number(draft) },
              {
                onSuccess: () => {
                  setDraft(null)
                  toast("Today’s count saved.")
                },
              },
            )
          }
        />
      </View>
    </View>
  )
}
