import * as z from "zod"

const call = z.int().positive()

const callEvent = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("unavailable") }),
  z.object({ type: z.literal("started"), call }),
  z.object({ type: z.literal("failed"), call }),
  z.object({ type: z.literal("ended"), call }),
  z.object({ type: z.literal("error"), call, error: z.unknown() }),
  z.object({ type: z.literal("speech"), call, speaking: z.boolean() }),
  z.object({
    type: z.literal("level"),
    call,
    source: z.enum(["partner", "learner"]),
    value: z.number().min(0).max(1),
  }),
  z.object({ type: z.literal("network"), call, status: z.string().max(80) }),
  z.object({ type: z.literal("muted"), call, muted: z.boolean() }),
  z.object({
    type: z.literal("transcript"),
    call,
    role: z.enum(["user", "assistant"]),
    text: z.string().max(20_000),
    final: z.boolean(),
  }),
])
export type CallEvent = z.infer<typeof callEvent>

export type CallCommand =
  | { type: "start"; call: number; key: string; assistant: string }
  | { type: "stop" }
  | { type: "mute"; call: number; muted: boolean }

export function parseCallEvent(data: string): CallEvent | undefined {
  try {
    return callEvent.safeParse(JSON.parse(data)).data
  } catch {
    return
  }
}

export const callScript = (command: CallCommand) =>
  `window.soramiCall && window.soramiCall(${JSON.stringify(command).replace(/</g, "\\u003c")}); true;`
