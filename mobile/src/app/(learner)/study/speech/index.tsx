import { useState } from "react"
import { Redirect } from "expo-router"
import { newStudySessionPath } from "@/lib/study-session-path"

export default function NewSpeechSession() {
  const [path] = useState(() => newStudySessionPath("speech"))
  return <Redirect href={path} />
}
