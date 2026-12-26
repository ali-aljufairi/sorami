import { useState } from "react"
import { Redirect } from "expo-router"
import { newStudySessionPath } from "@/lib/study-session-path"

export default function NewPlan() {
  const [href] = useState(() => newStudySessionPath("agent"))
  return <Redirect href={href} />
}
