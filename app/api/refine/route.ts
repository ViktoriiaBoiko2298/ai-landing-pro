import OpenAI from "openai"
import { NextResponse } from "next/server"

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
})

export async function POST(req: Request) {
  try {
    const {
      section,
      content,
      instruction = "Make it clearer and more persuasive.",
      model = "gpt-4o-mini"
    } = await req.json()

    if (typeof section !== "string" || typeof content !== "string" || !content.trim()) {
      return NextResponse.json(
        { error: "Invalid section refine request" },
        { status: 400 }
      )
    }

    const completion = await openai.chat.completions.create({
      model: typeof model === "string" && model.trim() ? model.trim() : "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You improve landing-page copy. Preserve the original language. Keep it concise and conversion-focused."
        },
        {
          role: "user",
          content: `
Section: ${section}
Instruction: ${instruction}

Original content:
${content}

Rules:
- Return only the improved content.
- Keep same format type (single paragraph remains paragraph, bullet list remains line-separated bullets).
`.trim()
        }
      ]
    })

    return NextResponse.json({
      text: completion.choices[0].message.content ?? ""
    })
  } catch {
    return NextResponse.json(
      { error: "Failed to refine section" },
      { status: 500 }
    )
  }
}
