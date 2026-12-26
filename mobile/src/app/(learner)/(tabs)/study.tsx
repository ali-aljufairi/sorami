import { StudyHub } from "@/components/study-hub/study-hub"
import { Screen } from "@/components/ui"

export default function Study() {
  return (
    <Screen title="Study" back={false}>
      <StudyHub />
    </Screen>
  )
}
