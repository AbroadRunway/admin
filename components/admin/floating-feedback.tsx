"use client"

import { useEffect, useState } from "react"
import { AlertTriangle, CheckCircle2, X } from "lucide-react"

type FloatingFeedbackProps = {
  error?: string
  success?: string
  onDismissError?: () => void
  onDismissSuccess?: () => void
}

function FeedbackCard({
  kind,
  message,
  onDismiss,
  onPauseStart,
  onPauseEnd,
}: {
  kind: "error" | "success"
  message: string
  onDismiss?: () => void
  onPauseStart?: () => void
  onPauseEnd?: () => void
}) {
  const isError = kind === "error"
  return (
    <div
      className={
        isError
          ? "rounded-lg border border-destructive/30 bg-background shadow-lg"
          : "rounded-lg border border-success/30 bg-background shadow-lg"
      }
      role="status"
      aria-live="polite"
      onMouseEnter={onPauseStart}
      onMouseLeave={onPauseEnd}
      onFocus={onPauseStart}
      onBlur={onPauseEnd}
    >
      <div className="flex items-start gap-2 px-3 py-2.5">
        {isError ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
        )}
        <p className={isError ? "flex-1 text-xs text-destructive" : "flex-1 text-xs text-success"}>
          {message}
        </p>
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label={`Dismiss ${kind}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  )
}

export function FloatingFeedback({
  error,
  success,
  onDismissError,
  onDismissSuccess,
}: FloatingFeedbackProps) {
  const [pausedKind, setPausedKind] = useState<"error" | "success" | null>(null)

  useEffect(() => {
    if (!error || !onDismissError || pausedKind === "error") return undefined
    const timer = setTimeout(() => {
      onDismissError()
    }, 7000)
    return () => clearTimeout(timer)
  }, [error, onDismissError, pausedKind])

  useEffect(() => {
    if (!success || !onDismissSuccess || pausedKind === "success") return undefined
    const timer = setTimeout(() => {
      onDismissSuccess()
    }, 3500)
    return () => clearTimeout(timer)
  }, [success, onDismissSuccess, pausedKind])

  if (!error && !success) return null

  return (
    <div className="fixed right-4 top-4 z-[120] w-[calc(100vw-2rem)] max-w-sm space-y-2">
      {error ? (
        <FeedbackCard
          kind="error"
          message={error}
          onDismiss={onDismissError}
          onPauseStart={() => setPausedKind("error")}
          onPauseEnd={() => setPausedKind((p) => (p === "error" ? null : p))}
        />
      ) : null}
      {success ? (
        <FeedbackCard
          kind="success"
          message={success}
          onDismiss={onDismissSuccess}
          onPauseStart={() => setPausedKind("success")}
          onPauseEnd={() => setPausedKind((p) => (p === "success" ? null : p))}
        />
      ) : null}
    </div>
  )
}
