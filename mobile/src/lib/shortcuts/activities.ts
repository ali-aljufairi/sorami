import {
  BookOpen,
  Clapperboard,
  Layers,
  MessagesSquare,
  Mic,
  NotebookPen,
  PencilLine,
  Puzzle,
  Radio,
  Route,
  SpellCheck,
  type LucideIcon,
} from "lucide-react-native"

export type StudyActivity = {
  type: string
  title: string
  description: string
  icon: LucideIcon
  session?: boolean
}

export const studyActivities: StudyActivity[] = [
  { type: "words", title: "Vocabulary", description: "Match words to readings and meanings.", icon: Layers },
  {
    type: "kanji",
    title: "Kanji",
    description: "Recognize characters and their readings.",
    icon: SpellCheck,
  },
  {
    type: "grammar",
    title: "Grammar",
    description: "Complete sentences with the right structure.",
    icon: NotebookPen,
  },
  { type: "reading", title: "Reading", description: "Answer questions about JLPT passages.", icon: BookOpen },
  {
    type: "chat",
    title: "Chat with Mochi",
    description: "Ask questions, talk in Japanese or check a sentence.",
    icon: MessagesSquare,
    session: true,
  },
  {
    type: "word-builder",
    title: "Word Builder",
    description: "Make words from kanji against the clock.",
    icon: Puzzle,
  },
  {
    type: "drawing",
    title: "Handwriting",
    description: "Trace characters and check your writing.",
    icon: PencilLine,
    session: true,
  },
  {
    type: "agent",
    title: "Study planner",
    description: "Plan your next steps around a goal.",
    icon: Route,
    session: true,
  },
  {
    type: "speech",
    title: "Speak and describe",
    description: "Describe a scene and get feedback.",
    icon: Mic,
    session: true,
  },
  {
    type: "companion-study",
    title: "Conversation",
    description: "Talk out loud with an AI partner.",
    icon: Radio,
    session: true,
  },
  { type: "clips", title: "Clips", description: "Practice with short Japanese videos.", icon: Clapperboard },
]

export const activityGroups = [
  { name: "All", types: [] },
  { name: "JLPT", types: ["words", "kanji", "reading", "grammar"] },
  { name: "Speak & write", types: ["drawing", "speech", "companion-study"] },
  { name: "Get help", types: ["chat", "agent"] },
]
