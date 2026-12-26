import { useState } from "react"
import { Redirect } from "expo-router"
import { newStudySessionPath } from "@/lib/study-session-path"

export default function NewDrawingSession() {
  const [path] = useState(() => newStudySessionPath("drawing"))
  return <Redirect href={path} />
}
