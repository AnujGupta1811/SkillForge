// components/tech-stack-input.tsx
"use client"

import { useRef, useState, type KeyboardEvent } from "react"
import { Plus, X } from "lucide-react"

interface TechStackInputProps {
    value: string[]
    onChange: (next: string[]) => void
}

export function TechStackInput({ value, onChange }: TechStackInputProps) {
    const [adding, setAdding] = useState(false)
    const [draft, setDraft] = useState("")
    const inputRef = useRef<HTMLInputElement>(null)

    const startAdding = () => {
        setAdding(true)
        setDraft("")
        // Focus on next tick so the input is mounted
        setTimeout(() => inputRef.current?.focus(), 0)
    }

    const commit = () => {
        const trimmed = draft.trim()
        if (trimmed && !value.includes(trimmed)) {
            onChange([...value, trimmed])
        }
        setDraft("")
        setAdding(false)
    }

    const cancel = () => {
        setDraft("")
        setAdding(false)
    }

    const remove = (tag: string) => {
        onChange(value.filter((t) => t !== tag))
    }

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") {
            e.preventDefault()
            commit()
        } else if (e.key === "Escape") {
            e.preventDefault()
            cancel()
        }
    }

    return (
        <div className="flex flex-wrap items-center gap-2">
            {value.map((tag) => (
                <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm font-medium text-muted-foreground"
                >
                    {tag}
                    <button
                        type="button"
                        onClick={() => remove(tag)}
                        className="-mr-1 rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        aria-label={`Remove ${tag}`}
                    >
                        <X className="h-3 w-3" />
                    </button>
                </span>
            ))}

            {adding ? (
                <input
                    ref={inputRef}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={commit}
                    onKeyDown={handleKeyDown}
                    placeholder="Technology name"
                    className="h-7 rounded-full border border-border bg-card px-3 text-sm text-foreground outline-none ring-ring/20 placeholder:text-muted-foreground focus:border-ember focus:ring-2"
                />
            ) : (
                <button
                    type="button"
                    onClick={startAdding}
                    className="inline-flex items-center gap-1 rounded-full border border-dashed border-input px-3 py-1 text-sm font-medium text-muted-foreground transition-colors hover:border-ember hover:text-ember"
                >
                    <Plus className="h-3 w-3" />
                    Add technology
                </button>
            )}
        </div>
    )
}
