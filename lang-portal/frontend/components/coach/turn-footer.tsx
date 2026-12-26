import Link from "next/link"
import { ArrowRight, RotateCcw } from "lucide-react"
import type { CoachTurn } from "@/lib/coach"
import styles from "./coach.module.css"

export function TurnFooter({
  turn,
  onRetry,
  onNavigate,
}: {
  turn: CoachTurn
  onRetry?: () => void
  onNavigate?: () => void
}) {
  return (
    <>
      {turn.links.map((link) => (
        <Link key={link.href} className={styles.link} href={link.href} onNavigate={onNavigate}>
          {link.label}
          <ArrowRight size={18} aria-hidden />
        </Link>
      ))}
      {turn.error && (
        <div className={styles.error}>
          <span role="alert">{turn.error}</span>
          {turn.needsPlan ? (
            <Link className="text-link" href="/pricing" onNavigate={onNavigate}>
              See plans
            </Link>
          ) : (
            onRetry && (
              <button type="button" onClick={onRetry}>
                <RotateCcw size={16} aria-hidden />
                Retry
              </button>
            )
          )}
        </div>
      )}
    </>
  )
}
