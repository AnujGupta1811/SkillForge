// components/contribution-requests-panel.tsx
"use client"

import { useState } from "react"
import { ChevronDown, ChevronUp, Check, X, Loader2, Inbox } from "lucide-react"
import { Button } from "@/components/ui/button"

export interface ContributionRequest {
  id: string
  status: string
  feature_id: string
  user_id: string
  user: {
    id: string
    full_name: string
    avatar_url: string | null
  } | null
  feature: {
    id: string
    title: string
  } | null
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function ContributorAvatar({ name, avatarUrl }: { name: string; avatarUrl?: string | null }) {
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={name}
        className="h-9 w-9 shrink-0 rounded-full object-cover"
      />
    )
  }

  return (
    <div
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
      style={{ backgroundColor: "var(--ember-soft)", color: "var(--ember-strong)" }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  )
}

interface ContributionRequestsPanelProps {
  requests: ContributionRequest[]
  onApprove: (request: ContributionRequest) => Promise<void>
  onDecline: (request: ContributionRequest) => Promise<void>
}

export function ContributionRequestsPanel({
  requests,
  onApprove,
  onDecline,
}: ContributionRequestsPanelProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [loadingAction, setLoadingAction] = useState<string | null>(null)

  const pendingRequests = requests.filter((r) => r.status === "pending")

  async function handleAction(request: ContributionRequest, action: "approve" | "decline") {
    setLoadingId(request.id)
    setLoadingAction(action)
    try {
      if (action === "approve") {
        await onApprove(request)
      } else {
        await onDecline(request)
      }
    } finally {
      setLoadingId(null)
      setLoadingAction(null)
    }
  }

  return (
    <div
      className="rounded-xl border bg-card shadow-sm"
      style={{ borderColor: "var(--border)" }}
    >
      {/* Header */}
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        className="flex w-full items-center justify-between rounded-xl px-5 py-4 text-left transition-colors hover:bg-muted/50"
      >
        <div className="flex items-center gap-3">
          <h2
            className="text-sm font-semibold"
            style={{ color: "var(--foreground)" }}
          >
            Contribution Requests
          </h2>
          {pendingRequests.length > 0 && (
            <span
              className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ember px-1.5 text-xs font-bold text-ember-foreground"
            >
              {pendingRequests.length}
            </span>
          )}
        </div>
        {collapsed ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronUp className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      {/* Body */}
      {!collapsed && (
        <div className="border-t px-5 pb-4 pt-3" style={{ borderColor: "var(--border)" }}>
          {pendingRequests.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-full"
                style={{ backgroundColor: "var(--muted)" }}
              >
                <Inbox className="h-5 w-5 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">No pending requests</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {pendingRequests.map((request) => {
                const isLoading = loadingId === request.id
                return (
                  <li
                    key={request.id}
                    className="flex items-center gap-3 rounded-lg border bg-card p-3 transition-all"
                    style={{ borderColor: "var(--border)" }}
                  >
                    {/* Contributor info */}
                    <ContributorAvatar
                      name={request.user?.full_name || "Unknown"}
                      avatarUrl={request.user?.avatar_url}
                    />

                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span
                        className="truncate text-sm font-medium"
                        style={{ color: "var(--foreground)" }}
                      >
                        {request.user?.full_name || "Unknown User"}
                      </span>
                      <span
                        className="truncate text-xs"
                        style={{ color: "var(--muted-foreground)" }}
                      >
                        wants to work on{" "}
                        <span className="font-medium text-ember">
                          {request.feature?.title || "Unknown Feature"}
                        </span>
                      </span>
                    </div>

                    {/* Action buttons */}
                    <div className="flex shrink-0 gap-2">
                      <Button
                        size="sm"
                        onClick={() => handleAction(request, "approve")}
                        disabled={isLoading}
                        className="h-8 px-3 bg-success text-primary-foreground hover:bg-success/90"
                      >
                        {isLoading && loadingAction === "approve" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <>
                            <Check className="mr-1 h-3.5 w-3.5" />
                            Approve
                          </>
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleAction(request, "decline")}
                        disabled={isLoading}
                        className="h-8 px-3 border-destructive/30 text-destructive hover:bg-destructive-soft hover:text-destructive"
                      >
                        {isLoading && loadingAction === "decline" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <>
                            <X className="mr-1 h-3.5 w-3.5" />
                            Decline
                          </>
                        )}
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
