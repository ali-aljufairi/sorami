import { useState } from "react"
import { Redirect } from "expo-router"
import { newStudySessionPath } from "@/lib/study-session-path"

export default function NewChat() {
  const [href] = useState(() => newStudySessionPath("chat"))
  return <Redirect href={href} />
}
