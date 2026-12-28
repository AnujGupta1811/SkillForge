"use client"

import { useState, useEffect } from "react"
import { AI_MODELS } from "@/lib/ai-models"
import { Sidebar } from "@/components/sidebar"
import { Settings, ExternalLink, Key, CheckCircle2, Loader2, AlertCircle, Trash2 } from "lucide-react"

type Provider = 'anthropic' | 'gemini'

export default function SettingsPage() {
  const [selectedProvider, setSelectedProvider] = useState<Provider>('anthropic')
  const [apiKey, setApiKey] = useState("")
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(true)
  const [anthropicPreview, setAnthropicPreview] = useState<string | null>(null)
  const [geminiPreview, setGeminiPreview] = useState<string | null>(null)
  const [preferredProvider, setPreferredProvider] = useState<Provider>('anthropic')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [switchingProvider, setSwitchingProvider] = useState(false)

  useEffect(() => {
    fetchKeyStatus()
  }, [])

  async function fetchKeyStatus() {
    try {
      const res = await fetch("/api/user/api-key")
      const data = await res.json()
      if (data.anthropic?.has_key) setAnthropicPreview(data.anthropic.key_preview)
      else setAnthropicPreview(null)
      if (data.gemini?.has_key) setGeminiPreview(data.gemini.key_preview)
      else setGeminiPreview(null)
      const pref: Provider = data.preferred_provider || 'anthropic'
      setPreferredProvider(pref)
      setSelectedProvider(pref)
    } catch (e) {
      console.error("Failed to fetch key status", e)
    } finally {
      setChecking(false)
    }
  }

  const currentPreview = selectedProvider === 'anthropic' ? anthropicPreview : geminiPreview
  const keyPrefix = selectedProvider === 'anthropic' ? 'sk-ant-' : 'AIza'
  const isValidKey = apiKey.startsWith(keyPrefix)
  const bothKeysPresent = !!anthropicPreview && !!geminiPreview

  function selectProvider(p: Provider) {
    setSelectedProvider(p)
    setApiKey("")
    setError(null)
    setShowDeleteConfirm(false)
    setSuccess(false)
  }

  async function handleSave() {
    setLoading(true)
    setError(null)
    setSuccess(false)

    try {
      const res = await fetch("/api/user/api-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: apiKey, provider: selectedProvider }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || "Failed to save API key")
      } else {
        setSuccess(true)
        setApiKey("")
        setTimeout(() => {
          fetchKeyStatus()
          setSuccess(false)
        }, 2000)
      }
    } catch (e) {
      setError("An unexpected error occurred")
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    setLoading(true)
    try {
      const res = await fetch(`/api/user/api-key?provider=${selectedProvider}`, { method: "DELETE" })
      if (res.ok) {
        if (selectedProvider === 'anthropic') setAnthropicPreview(null)
        else setGeminiPreview(null)
        setShowDeleteConfirm(false)
      }
    } catch (e) {
      console.error("Failed to delete key", e)
    } finally {
      setLoading(false)
    }
  }

  async function handleSwitchProvider() {
    const newProvider: Provider = preferredProvider === 'anthropic' ? 'gemini' : 'anthropic'
    setSwitchingProvider(true)
    try {
      const res = await fetch("/api/user/api-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferred_provider: newProvider }),
      })
      if (res.ok) {
        setPreferredProvider(newProvider)
      }
    } catch (e) {
      console.error("Failed to switch provider", e)
    } finally {
      setSwitchingProvider(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-card pt-14 lg:pt-0">
      <Sidebar activeHref="/dashboard/settings" />

      <main className="flex-1 px-4 py-8 sm:px-8">
        <div className="mx-auto max-w-3xl">
          <header className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-ember-soft rounded-lg">
                <Settings className="h-6 w-6 text-ember" />
              </div>
              <h1 className="text-2xl font-bold text-foreground">Settings</h1>
            </div>
            <p className="text-muted-foreground">Manage your account and API keys</p>
          </header>

          {checking ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-ember" />
            </div>
          ) : (
            <div className="space-y-6">
              <div className="rounded-xl border border-border bg-card p-6">
                <div className="mb-6">
                  <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                    <Key className="h-5 w-5 text-ember" />
                    AI Provider
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Choose your AI provider and add your API key. Your key is used for
                    problem curation and project generation.
                  </p>
                </div>

                {/* Provider Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                  {/* Anthropic */}
                  <button
                    onClick={() => selectProvider('anthropic')}
                    className={`relative text-left rounded-xl border-2 p-4 transition-all hover:shadow-md ${
                      selectedProvider === 'anthropic'
                        ? 'border-ember bg-ember-soft'
                        : 'border-border bg-card'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <span className="text-lg font-bold text-ember">Claude</span>
                      {anthropicPreview && (
                        <span className="text-[10px] font-medium text-success bg-success-soft border border-success/30 px-2 py-0.5 rounded-full">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-muted-foreground mb-1">{AI_MODELS.anthropic}</p>
                    <p className="text-sm text-foreground font-medium mb-1">Most capable. Best project specs.</p>
                    <p className="text-xs text-muted-foreground mb-3">~$0.01–0.03 per call. $5 free credits to start.</p>
                    <a
                      href="https://console.anthropic.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-xs font-medium text-ember hover:underline flex items-center gap-1"
                    >
                      Get key <ExternalLink className="h-3 w-3" />
                    </a>
                  </button>

                  {/* Gemini */}
                  <button
                    onClick={() => selectProvider('gemini')}
                    className={`relative text-left rounded-xl border-2 p-4 transition-all hover:shadow-md ${
                      selectedProvider === 'gemini'
                        ? 'border-info/30 bg-info-soft'
                        : 'border-border bg-card'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <span className="text-lg font-bold text-info">Gemini</span>
                      <span className="text-[10px] font-medium text-success bg-success-soft px-2 py-0.5 rounded-full">
                        FREE TIER
                      </span>
                    </div>
                    <p className="text-xs font-mono text-muted-foreground mb-1">{AI_MODELS.gemini}</p>
                    <p className="text-sm text-foreground font-medium mb-1">Free tier available. Great for getting started.</p>
                    <p className="text-xs text-muted-foreground mb-3">Free tier: 15 req/min, 1500/day. No credit card needed.</p>
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-xs font-medium text-info hover:underline flex items-center gap-1"
                    >
                      Get key <ExternalLink className="h-3 w-3" />
                    </a>
                  </button>
                </div>

                {/* Key input for selected provider */}
                <div className="border-t border-border pt-5">
                  {selectedProvider === 'gemini' && !currentPreview && (
                    <div className="mb-3 flex items-center gap-2">
                      <span className="text-xs font-medium text-success bg-success-soft px-2 py-0.5 rounded-full">
                        FREE TIER AVAILABLE
                      </span>
                      <span className="text-xs text-muted-foreground">No credit card needed</span>
                    </div>
                  )}

                  {currentPreview ? (
                    <div className="space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                        <div className="flex-1 font-mono text-sm bg-muted/50 border border-border rounded-lg px-4 py-3 text-muted-foreground">
                          {currentPreview}
                        </div>
                        <div className="flex items-center gap-2 px-3 py-1 bg-success-soft text-success rounded-full text-xs font-medium border border-success/30">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Active
                        </div>
                      </div>

                      {!showDeleteConfirm ? (
                        <button
                          onClick={() => setShowDeleteConfirm(true)}
                          className="text-sm font-medium text-destructive hover:text-destructive flex items-center gap-1.5"
                        >
                          <Trash2 className="h-4 w-4" />
                          Remove Key
                        </button>
                      ) : (
                        <div className="bg-destructive-soft border border-destructive/30 rounded-lg p-4">
                          <p className="text-sm text-destructive font-medium mb-3">
                            Are you sure? You won&apos;t be able to use AI features without a key.
                          </p>
                          <div className="flex items-center gap-3">
                            <button
                              onClick={handleDelete}
                              disabled={loading}
                              className="bg-destructive text-destructive-foreground text-sm px-4 py-2 rounded-lg hover:bg-destructive disabled:opacity-50"
                            >
                              {loading ? "Removing..." : "Yes, remove"}
                            </button>
                            <button
                              onClick={() => setShowDeleteConfirm(false)}
                              className="text-muted-foreground text-sm px-4 py-2 rounded-lg hover:bg-muted"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-foreground mb-1.5">
                          {selectedProvider === 'anthropic' ? 'Anthropic' : 'Gemini'} API Key
                        </label>
                        <input
                          type="password"
                          placeholder={selectedProvider === 'anthropic' ? 'sk-ant-...' : 'AIza...'}
                          value={apiKey}
                          onChange={(e) => setApiKey(e.target.value)}
                          className="w-full px-4 py-2.5 rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all"
                        />
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          Your key is stored securely and never shared
                        </p>
                      </div>

                      {error && (
                        <div className="flex items-center gap-2 text-sm text-destructive bg-destructive-soft p-3 rounded-lg border border-destructive/30">
                          <AlertCircle className="h-4 w-4" />
                          {error}
                        </div>
                      )}

                      {success && (
                        <div className="flex items-center gap-2 text-sm text-success bg-success-soft p-3 rounded-lg border border-success/30">
                          <CheckCircle2 className="h-4 w-4" />
                          API key verified and saved!
                        </div>
                      )}

                      <button
                        onClick={handleSave}
                        disabled={loading || !isValidKey}
                        className="w-full sm:w-auto bg-primary text-primary-foreground px-6 py-2.5 rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        {loading ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Verifying...
                          </>
                        ) : (
                          "Save & Verify Key"
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {/* Active provider indicator — only when both keys are saved */}
                {bothKeysPresent && (
                  <div className="mt-6 pt-5 border-t border-border flex items-center justify-between flex-wrap gap-3">
                    <p className="text-sm text-foreground">
                      Currently using:{" "}
                      <span className="font-medium">
                        {preferredProvider === 'anthropic' ? 'Anthropic Claude' : 'Google Gemini'}
                      </span>
                    </p>
                    <button
                      onClick={handleSwitchProvider}
                      disabled={switchingProvider}
                      className="text-sm font-medium text-muted-foreground hover:text-foreground px-4 py-2 rounded-lg border border-border hover:border-input transition-all disabled:opacity-50 flex items-center gap-2"
                    >
                      {switchingProvider ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin" />
                          Switching...
                        </>
                      ) : (
                        `Switch to ${preferredProvider === 'anthropic' ? 'Gemini' : 'Anthropic'}`
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
