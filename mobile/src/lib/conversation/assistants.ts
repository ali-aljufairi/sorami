export type Assistant = { id: string; name: string; example: string; meaning: string }

export const assistants: [Assistant, ...Assistant[]] = [
  {
    id: "815decc2-cab8-4907-9472-cbd6f882f232",
    name: "Casual Talk",
    example: "週末、何してた？",
    meaning: "What did you do over the weekend?",
  },
  {
    id: "709d3490-2dbd-414b-9855-84060073fce9",
    name: "Job Interview",
    example: "本日はよろしくお願いします。",
    meaning: "Thank you for meeting with me today.",
  },
  {
    id: "e1a9b76f-c493-4a09-ad6b-5e123184bad2",
    name: "Keigo",
    example: "少々お時間をいただけますか。",
    meaning: "Could I have a moment of your time?",
  },
  {
    id: "136fcc43-0ba0-4092-999a-d13b871747db",
    name: "Angry Customer",
    example: "ご迷惑をおかけして申し訳ございません。",
    meaning: "I’m very sorry for the inconvenience.",
  },
]

export const assistantById = (id: string) => assistants.find((option) => option.id === id) ?? assistants[0]
