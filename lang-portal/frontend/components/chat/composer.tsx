import { ArrowUp, Square } from "lucide-react"
import { useRef, type RefObject } from "react"
import { questionLimit } from "@/lib/coach"

interface ComposerProps {
  field: RefObject<HTMLTextAreaElement | null>
  value: string
  onChange: (value: string) => void
  onSend: () => void
  onStop: () => void
  busy: boolean
}

export function Composer({ field, value, onChange, onSend, onStop, busy }: ComposerProps) {
  const composing = useRef(false)
  return (
    <form
      className="flex items-end gap-2 border border-input bg-card p-2 focus-within:border-primary focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring"
      onSubmit={(event) => {
        event.preventDefault()
        if (!busy && value.trim()) onSend()
      }}
    >
      <textarea
        ref={field}
        id="message-mochi"
        aria-label="Message Mochi"
        placeholder="Message Mochi"
        title="Shift + Enter for a new line"
        rows={2}
        maxLength={questionLimit}
        value={value}
        className="min-h-12 min-w-0 flex-1 resize-none px-1 text-base leading-6 outline-none placeholder:text-muted-foreground"
        onChange={(event) => onChange(event.target.value)}
        onCompositionStart={() => {
          composing.current = true
        }}
        onCompositionEnd={() => {
          composing.current = false
        }}
        onKeyDown={(event) => {
          if (
            event.key !== "Enter" ||
            event.shiftKey ||
            composing.current ||
            event.nativeEvent.isComposing ||
            event.nativeEvent.keyCode === 229
          )
            return
          event.preventDefault()
          event.currentTarget.form?.requestSubmit()
        }}
      />
      {busy ? (
        <button
          type="button"
          aria-label="Stop response"
          title="Stop response"
          onClick={onStop}
          className="grid size-11 shrink-0 place-items-center bg-foreground text-background hover:bg-destructive hover:text-destructive-foreground"
        >
          <Square aria-hidden className="size-4 fill-current" />
        </button>
      ) : (
        <button
          type="submit"
          aria-label="Send message"
          title="Send message"
          disabled={!value.trim()}
          className="grid size-11 shrink-0 place-items-center bg-primary text-primary-foreground hover:opacity-90 disabled:bg-muted disabled:text-muted-foreground"
        >
          <ArrowUp className="size-6" aria-hidden />
        </button>
      )}
    </form>
  )
}
