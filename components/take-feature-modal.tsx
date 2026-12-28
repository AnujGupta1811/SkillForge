// components/take-feature-modal.tsx
"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { CheckCircle2, Loader2 } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import type { Feature } from "@/lib/types"
import { InlineError, errorMessageFrom } from "@/components/error-state"

interface TakeFeatureModalProps {
  feature: Feature | null
  projectId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function TakeFeatureModal({ feature, projectId, open, onOpenChange, onSuccess }: TakeFeatureModalProps) {
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setSubmitting(false)
      setSubmitted(false)
      setSubmitError(null)
    }
  }, [open])

  async function handleSubmit() {
    if (!feature) return
    setSubmitting(true)
    try {
      const res = await fetch("/api/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId,
          feature_ids: [feature.id],
        }),
      })
      if (res.ok) {
        setSubmitted(true)
        onSuccess()
      } else {
        setSubmitError(await errorMessageFrom(res, "Your request couldn't be sent."))
      }
    } catch (err) {
      console.error("Failed to request contribution:", err)
      setSubmitError("Your request couldn't be sent. Check your connection.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle style={{ color: "var(--foreground)" }}>
            {submitted ? "Request Sent!" : "Request to contribute"}
          </DialogTitle>
          <DialogDescription style={{ color: "var(--muted-foreground)" }}>
            {submitted
              ? "The project lead will review your request."
              : "Request to work on this feature. The Lead Engineer will review your request."}
          </DialogDescription>
        </DialogHeader>

        {submitted ? (
          <div className="flex flex-col items-center gap-3 py-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success-soft">
              <CheckCircle2 className="h-6 w-6 text-success" />
            </div>
            <p className="text-sm font-medium text-foreground">Request sent successfully</p>
            <p className="text-center text-xs text-muted-foreground">
              You&apos;ll be assigned to &quot;{feature?.title}&quot; once approved.
            </p>
            <Button
              onClick={() => onOpenChange(false)}
              className="mt-2 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              Done
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Feature info */}
            <div className="rounded-lg border border-border bg-muted/50 p-4">
              <p className="text-sm font-medium text-foreground">{feature?.title}</p>
              {feature?.description && (
                <p className="mt-1 text-xs text-muted-foreground">{feature.description}</p>
              )}
            </div>

            {submitError && <InlineError message={submitError} />}

            <div className="flex flex-col gap-2">
              <Button
                onClick={handleSubmit}
                disabled={submitting}
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending…
                  </>
                ) : (
                  "Request to contribute"
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                style={{ color: "var(--muted-foreground)" }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
