import { NextRequest, NextResponse } from 'next/server'
import { getUserAIConfig } from '@/lib/get-user-api-key'
import { callAI } from '@/lib/ai-call'
import { parseGenerateProject } from '@/lib/validation'

export async function POST(req: NextRequest) {
    try {
        let config: { provider: string; apiKey: string }
        try {
          config = await getUserAIConfig()
        } catch (e: any) {
          if (e.message === 'NO_API_KEY') {
            return NextResponse.json({
              error: 'NO_API_KEY',
              message: 'Please add your Anthropic or Gemini API key in Settings to use this feature.'
            }, { status: 402 })
          }
          return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const parsed = parseGenerateProject(await req.json().catch(() => null))
        if (!parsed.ok) {
          return NextResponse.json({ error: parsed.error }, { status: 400 })
        }
        const { problem, skill, difficulty } = parsed.value

        console.log('[generate-project] Request received:', { title: problem?.title, skill, difficulty })

        const prompt = `You are a technical project architect for software engineers.

An engineer selected this problem to solve:
Title: ${problem.title}
Description: ${problem.description}
Source: ${problem.source}
Tags: ${problem.tags.join(', ')}
Difficulty: ${difficulty || 'not specified'}
Skill focus: ${skill || 'not specified'}

Generate a complete project spec they can build to solve this problem.
Return ONLY valid JSON, no markdown, no explanation.

{
  "name": "short project name (3-5 words)",
  "pitch": "one sentence explaining what this project does and why it matters",
  "problem": "2-3 sentences describing the problem this project solves",
  "tech_stack": ["list", "of", "5-7", "technologies"],
  "features": [
    {
      "id": "f1",
      "type": "Backend",
      "title": "Feature name",
      "description": "What this feature does and what the engineer will learn building it"
    }
  ]
}

Rules:
- Generate exactly 5-7 features
- Features should be ordered from foundational to advanced
- Tech stack should match the skill: ${skill || 'the problem'}
- Keep feature titles short (4-6 words max)
- Each feature must have a "type" field: one of "Backend", "Frontend", "API", "Testing", "DevOps", or "Feature"
- Make it genuinely useful, not a toy project`

        console.log('[generate-project] Calling AI API...')

        const raw = await callAI(config, prompt)

        console.log('[generate-project] AI response received')

        const clean = raw.replace(/```json|```/g, '').trim()

        let project
        try {
            project = JSON.parse(clean)
        } catch (parseErr) {
            console.error('[generate-project] JSON parse error:', parseErr)
            console.error('[generate-project] Raw response:', raw)
            return NextResponse.json(
                { error: 'Failed to parse AI response' },
                { status: 500 }
            )
        }

        console.log('[generate-project] Generated project:', project.name)

        return NextResponse.json({ project })
    } catch (err: any) {
        console.error('[generate-project] Error:', err?.message || err)
        console.error('[generate-project] Stack:', err?.stack)
        return NextResponse.json(
            { error: err?.message || 'Generation failed' },
            { status: 500 }
        )
    }
}
