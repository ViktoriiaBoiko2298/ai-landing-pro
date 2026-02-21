import OpenAI from "openai"
import { NextResponse } from "next/server"

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
})

type HeroVariant = {
  title: string
  subtitle: string
  cta: string
}

function safeParseVariants(raw: string): HeroVariant[] {
  const trimmed = raw.trim()
  try {
    const parsed = JSON.parse(trimmed) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((item) => {
        const candidate = item as Partial<HeroVariant>
        if (
          typeof candidate.title === "string" &&
          typeof candidate.subtitle === "string" &&
          typeof candidate.cta === "string"
        ) {
          return {
            title: candidate.title.trim(),
            subtitle: candidate.subtitle.trim(),
            cta: candidate.cta.trim()
          }
        }
        return null
      })
      .filter((item): item is HeroVariant => Boolean(item))
      .slice(0, 3)
  } catch {
    const lines = trimmed.split("\n").filter(Boolean).slice(0, 3)
    return lines.map((line, index) => ({
      title: line.replace(/^\d+[\).:-]?\s*/, "").trim(),
      subtitle: "Value proposition for this variant.",
      cta: index === 0 ? "Get Started" : "Learn More"
    }))
  }
}

export async function POST(req: Request) {
  try {
    const {
      idea = "",
      template = "saas",
      tone = "friendly",
      title = "",
      subtitle = "",
      cta = "",
      model = "gpt-4o-mini"
    } = await req.json()

    if (typeof idea !== "string" || !idea.trim()) {
      return NextResponse.json(
        { error: "Idea is required for variants" },
        { status: 400 }
      )
    }

    const completion = await openai.chat.completions.create({
      model: typeof model === "string" && model.trim() ? model.trim() : "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You generate conversion-focused hero A/B variants for landing pages."
        },
        {
          role: "user",
          content: `
Generate exactly 3 hero variants for this project.

Idea: ${idea}
Template: ${template}
Tone: ${tone}

Current hero title: ${typeof title === "string" ? title : ""}
Current hero subtitle: ${typeof subtitle === "string" ? subtitle : ""}
Current CTA: ${typeof cta === "string" ? cta : ""}

Return ONLY valid JSON array with 3 items:
[
  { "title": "...", "subtitle": "...", "cta": "..." }
]
`.trim()
        }
      ]
    })

    const raw = completion.choices[0].message.content ?? ""
    const variants = safeParseVariants(raw)
    if (variants.length === 0) {
      return NextResponse.json(
        { error: "Could not create variants" },
        { status: 500 }
      )
    }

    return NextResponse.json({ variants })
  } catch {
    return NextResponse.json(
      { error: "Failed to generate variants" },
      { status: 500 }
    )
  }
}
