import Link from "next/link"
import { ArrowRight, BarChart3, LayoutGrid, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Navbar } from "@/components/navbar"

const steps = [
  {
    title: "Find a problem",
    text: "Tell SkillForge your skill and level. It picks real open problems from GitHub, Hacker News and Stack Overflow.",
  },
  {
    title: "Get a project plan",
    text: "Claude or Gemini turns the problem you choose into a project with features and a tech stack.",
  },
  {
    title: "Build together",
    text: "Publish it to your company's board. Teammates ask to take features, and the project lead reviews their work.",
  },
  {
    title: "Get recognised",
    text: "Approved work earns points and shows on your profile. Managers see who is building what.",
  },
]

const features = [
  {
    icon: Search,
    title: "Problems worth solving",
    text: "Real problems at your level from GitHub, Hacker News and Stack Overflow, so you never settle for a toy project.",
  },
  {
    icon: LayoutGrid,
    title: "One board for the team",
    text: "Projects stay inside your company. Claim features, submit them for review and get feedback from the project lead.",
  },
  {
    icon: BarChart3,
    title: "Work your manager can see",
    text: "Points, an activity history and skill tags build up as you finish features. Managers get a team dashboard.",
  },
]

// A small, static picture of the project board (example content, not real data)
function BoardPreview() {
  const columns: { name: string; pill: string; cards: { title: string; tag: string; who?: string }[] }[] = [
    { name: "To do", pill: "bg-muted text-muted-foreground", cards: [{ title: "Slack alerts", tag: "To do" }] },
    { name: "In review", pill: "bg-warning-soft text-warning", cards: [{ title: "Webhook intake", tag: "In review", who: "EV" }] },
    { name: "Done", pill: "bg-success-soft text-success", cards: [{ title: "Label rules", tag: "Done", who: "SK" }] },
  ]
  return (
    <figure className="flex flex-col gap-3">
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-foreground">Bug Triage Bot</p>
          <p className="text-xs text-muted-foreground">2 of 3 features done</p>
        </div>
        <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-2/3 rounded-full bg-ember" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {columns.map((column) => (
            <div key={column.name} className="flex min-w-0 flex-col gap-2 rounded-lg bg-muted/60 p-2">
              <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{column.name}</p>
              {column.cards.map((card) => (
                <div key={card.title} className="flex flex-col gap-2 rounded-md border border-border bg-card p-2">
                  <p className="truncate text-xs font-medium text-foreground">{card.title}</p>
                  <div className="flex items-center justify-between gap-1">
                    <span className={`truncate rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${column.pill}`}>{card.tag}</span>
                    {card.who && (
                      <span className="hidden h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ember-soft text-[9px] font-bold text-ember-strong sm:flex">
                        {card.who}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-xs text-muted-foreground">Example project board</figcaption>
    </figure>
  )
}

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />

      <main className="flex-1">
        {/* 1. What it is */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-24">
          <div className="flex flex-col gap-6">
            <p className="text-sm font-medium text-ember">For engineers between client projects</p>
            <h1 className="text-4xl font-bold tracking-tight text-balance text-foreground sm:text-5xl">
              Turn downtime into recognition
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
              SkillForge finds real problems that match your skills, turns one into a project plan, and lets your team build
              it together. Every approved feature shows up on your profile and on your manager&apos;s dashboard.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/auth?mode=signup">
                  Get started
                  <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/auth">Sign in</Link>
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">AI features use your own Anthropic or Gemini API key.</p>
          </div>
          <BoardPreview />
        </section>

        {/* 2. How it works */}
        <section id="how-it-works" className="border-y border-border bg-card">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">How it works</h2>
            <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step, index) => (
                <li key={step.title} className="flex flex-col gap-2">
                  <span className="font-mono text-sm font-semibold text-ember">{String(index + 1).padStart(2, "0")}</span>
                  <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 3. What you get */}
        <section id="features" className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">What you get</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {features.map((feature) => (
              <div key={feature.title} className="flex flex-col gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-ember-soft text-ember-strong">
                  <feature.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="text-base font-semibold text-foreground">{feature.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{feature.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            <span className="font-semibold text-foreground">SkillForge</span> · Built for engineers between projects
          </p>
          <nav className="flex gap-5" aria-label="Footer">
            <a href="#how-it-works" className="hover:text-foreground">How it works</a>
            <Link href="/auth" className="hover:text-foreground">Sign in</Link>
            <Link href="/auth?mode=signup" className="font-medium text-ember hover:underline">Get started</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
