import { useState } from "react"
import { Redirect } from "expo-router"
import { newStudySessionPath } from "@/lib/study-session-path"

export default function NewConversation() {
  const [path] = useState(() => newStudySessionPath("companion-study"))
  return <Redirect href={path} />
}
