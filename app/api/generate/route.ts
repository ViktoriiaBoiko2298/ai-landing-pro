import OpenAI from "openai"
import { NextRequest, NextResponse } from "next/server"

import { getGenerationCost } from "@/lib/billing-config"
import { addCredits, spendCredits } from "@/lib/credits-store"
import { resolveWalletIdentity } from "@/lib/wallet-identity"

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
})

export const runtime = "nodejs"

export async function POST(req: NextRequest) {
  try {
    const {
      idea,
      model = "gpt-4o-mini",
      tone = "friendly",
      template = "saas",
      brandVoice,
      seoMode = false,
      keywordIntent = "",
      competitorUrl = "",
      competitorNotes = ""
    } = await req.json()

    if (!idea || typeof idea !== "string") {
      return NextResponse.json(
        { error: "Idea is required" },
        { status: 400 }
      )
    }

    const normalizedIdea = idea.trim()
    const normalizedKeywordIntent = typeof keywordIntent === "string"
      ? keywordIntent.trim()
      : ""
    const normalizedCompetitorUrl = typeof competitorUrl === "string"
      ? competitorUrl.trim()
      : ""
    const normalizedCompetitorNotes = typeof competitorNotes === "string"
      ? competitorNotes.trim()
      : ""

    const toneMap: Record<string, string> = {
      friendly: "Warm, clear, approachable.",
      premium: "Concise, elegant, high-trust.",
      bold: "Direct, energetic, confident.",
      professional: "Structured, precise, business-like.",
      playful: "Light, vivid, catchy."
    }

    const templateMap: Record<string, string> = {
      saas: "SaaS landing page",
      ecommerce: "E-commerce product landing page",
      agency: "Agency services landing page",
      app: "Mobile app landing page",
      personal: "Personal brand or creator landing page",
      cafe: "Cafe or restaurant landing page",
      course: "Online course landing page",
      healthcare: "Healthcare clinic landing page",
      realestate: "Real estate service landing page",
      beauty: "Beauty studio landing page",
      fitness: "Fitness studio landing page",
      fintech: "Fintech product landing page",
      nonprofit: "Non-profit campaign landing page",
      event: "Event registration landing page"
    }

    const normalizedBrandVoice = {
      audience:
        typeof brandVoice?.audience === "string" ? brandVoice.audience.trim() : "",
      toneRules:
        typeof brandVoice?.toneRules === "string" ? brandVoice.toneRules.trim() : "",
      bannedWords:
        typeof brandVoice?.bannedWords === "string" ? brandVoice.bannedWords.trim() : "",
      valueProps:
        typeof brandVoice?.valueProps === "string" ? brandVoice.valueProps.trim() : ""
    }

    const brandVoicePrompt = `
Brand voice profile:
- Audience: ${normalizedBrandVoice.audience || "Not specified"}
- Tone rules: ${normalizedBrandVoice.toneRules || "Not specified"}
- Banned words/phrases: ${normalizedBrandVoice.bannedWords || "None specified"}
- Value propositions: ${normalizedBrandVoice.valueProps || "Not specified"}
`.trim()

    const seoPrompt = seoMode
      ? `
SEO mode is enabled. Ensure output includes:
1) A single H1 and clear H2 sections.
2) Meta Title (up to ~60 chars).
3) Meta Description (up to ~155 chars).
4) Suggested URL Slug.
5) Primary Keyword Intent: ${normalizedKeywordIntent || "General commercial intent"}.
6) FAQ section with 3 Q&A pairs.
7) FAQ Schema JSON-LD in a fenced \`\`\`json block.
    `.trim()
      : "SEO mode is disabled."

    const competitorPrompt =
      normalizedCompetitorUrl || normalizedCompetitorNotes
        ? `
Competitive mode is enabled.
- Competitor URL: ${normalizedCompetitorUrl || "Not provided"}
- Competitor notes: ${normalizedCompetitorNotes || "Not provided"}
Use this as market reference, but produce stronger, clearer positioning and avoid copying.
`.trim()
        : "Competitive mode is disabled."

    const selectedModel =
      typeof model === "string" && model.trim()
        ? model.trim()
        : "gpt-4o-mini"
    const generationCost = getGenerationCost(selectedModel)

    const identity = await resolveWalletIdentity(req)
    if (!identity.accountUser) {
      return NextResponse.json(
        { error: "Login required" },
        { status: 401 }
      )
    }
    const walletId = identity.walletId

    const debit = await spendCredits(walletId, generationCost, "generate_request", {
      model: selectedModel
    })

    if (!debit.ok) {
      return NextResponse.json(
        {
          error: `Not enough credits. Required: ${generationCost}, available: ${debit.balance}.`,
          requiredCredits: generationCost,
          balance: debit.balance
        },
        { status: 402 }
      )
    }

    let generatedText = ""
    try {
      const completion = await openai.chat.completions.create({
        model: selectedModel,
        messages: [
          {
            role: "system",
            content:
              "You generate high-converting landing page copy in markdown. Keep structure practical and conversion-focused."
          },
          {
            role: "user",
            content: `
Create landing page content for: ${normalizedIdea}

Template type: ${templateMap[template] || template}
Tone: ${toneMap[tone] || tone}

${brandVoicePrompt}

${seoPrompt}

${competitorPrompt}

Output structure:
- Headline section
- Supporting paragraph
- 3-6 key benefits
- Social proof section
- Offer/pricing section
- Strong CTA section
`.trim()
          }
        ]
      })

      generatedText = completion.choices[0].message.content ?? ""
    } catch {
      await addCredits(walletId, generationCost, "refund", "generate_failed_refund", {
        model: selectedModel
      })
      throw new Error("Generation failed")
    }

    const title = normalizedIdea
      .split(/\s+/)
      .slice(0, 8)
      .join(" ")
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .trim() || "Untitled Project"

    const tags = [
      template,
      tone,
      selectedModel,
      seoMode ? "seo" : null,
      normalizedCompetitorUrl || normalizedCompetitorNotes ? "competitive" : null,
      normalizedKeywordIntent ? "intent" : null
    ].filter(Boolean)

    return NextResponse.json({
      text: generatedText,
      title,
      tags,
      model: selectedModel,
      creditsCharged: generationCost,
      balance: debit.balance,
      trialApplied: Boolean(debit.trialApplied)
    })
  } catch {
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}
