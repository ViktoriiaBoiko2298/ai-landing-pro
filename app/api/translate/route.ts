import OpenAI from 'openai'
import { NextResponse } from 'next/server'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

const languageMap: Record<'en' | 'uk' | 'ru', string> = {
  en: 'English',
  uk: 'Ukrainian',
  ru: 'Russian',
}

export async function POST(req: Request) {
  try {
    const { text, language } = (await req.json()) as {
      text?: string
      language?: 'en' | 'uk' | 'ru'
    }

    if (!text || !language || !(language in languageMap)) {
      return NextResponse.json(
        { error: 'Invalid translation request' },
        { status: 400 }
      )
    }

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content:
            'You are a precise translator for marketing copy. Preserve markdown structure, headings, lists, and tone.',
        },
        {
          role: 'user',
          content: `Translate the following text to ${languageMap[language]}.\n\nText:\n${text}`,
        },
      ],
    })

    return NextResponse.json({
      text: completion.choices[0].message.content ?? '',
    })
  } catch {
    return NextResponse.json(
      { error: 'Failed to translate text' },
      { status: 500 }
    )
  }
}
