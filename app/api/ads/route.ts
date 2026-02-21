import OpenAI from 'openai'
import { NextRequest, NextResponse } from 'next/server'

import { getAdsPackCost } from '@/lib/billing-config'
import { addCredits, spendCredits } from '@/lib/credits-store'
import { resolveWalletIdentity } from '@/lib/wallet-identity'

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

export const runtime = 'nodejs'

type AdsPack = {
  google: string[]
  meta: string[]
  tiktok: string[]
}

function normalizeList(value: unknown) {
  if (!Array.isArray(value)) return [] as string[]
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, 6)
}

function parseAdsPack(raw: string): AdsPack | null {
  try {
    const parsed = JSON.parse(raw) as Partial<AdsPack>
    const google = normalizeList(parsed.google)
    const meta = normalizeList(parsed.meta)
    const tiktok = normalizeList(parsed.tiktok)
    if (google.length === 0 && meta.length === 0 && tiktok.length === 0) return null
    return { google, meta, tiktok }
  } catch {
    return null
  }
}

export async function POST(req: NextRequest) {
  try {
    const payload = (await req.json().catch(() => ({}))) as {
      idea?: string
      text?: string
      tone?: string
      template?: string
      model?: string
    }

    const idea = typeof payload.idea === 'string' ? payload.idea.trim() : ''
    const text = typeof payload.text === 'string' ? payload.text.trim() : ''
    const tone = typeof payload.tone === 'string' ? payload.tone.trim() : 'friendly'
    const template = typeof payload.template === 'string' ? payload.template.trim() : 'saas'
    const model = typeof payload.model === 'string' && payload.model.trim() ? payload.model.trim() : 'gpt-4o-mini'

    if (!idea || !text) {
      return NextResponse.json({ error: 'Idea and text are required' }, { status: 400 })
    }

    const identity = await resolveWalletIdentity(req)
    if (!identity.accountUser) {
      return NextResponse.json({ error: 'Login required' }, { status: 401 })
    }

    const walletId = identity.walletId
    const adsPackCost = getAdsPackCost(model)

    const debit = await spendCredits(walletId, adsPackCost, 'ads_pack_request', { model })
    if (!debit.ok) {
      return NextResponse.json(
        {
          error: `Not enough credits. Required: ${adsPackCost}, available: ${debit.balance}.`,
          requiredCredits: adsPackCost,
          balance: debit.balance,
        },
        { status: 402 }
      )
    }

    try {
      const completion = await openai.chat.completions.create({
        model,
        messages: [
          {
            role: 'system',
            content:
              'You are a direct-response ad copywriter. Return only valid JSON with keys google, meta, tiktok. Each key must be an array of short ad lines.',
          },
          {
            role: 'user',
            content: `
Create ad creatives from this landing context.

Idea: ${idea}
Tone: ${tone}
Template: ${template}

Landing text:\n${text}

Rules:
- Keep each line concise and punchy.
- Focus on concrete benefit + call to action.
- No markdown.
- Return strict JSON:
{
  "google": ["..."],
  "meta": ["..."],
  "tiktok": ["..."]
}
`.trim(),
          },
        ],
      })

      const raw = completion.choices[0].message.content ?? ''
      const parsed = parseAdsPack(raw)
      if (!parsed) {
        await addCredits(walletId, adsPackCost, 'refund', 'ads_pack_failed_refund', { model })
        return NextResponse.json({ error: 'Failed to parse ads response' }, { status: 500 })
      }

      return NextResponse.json({
        pack: parsed,
        creditsCharged: adsPackCost,
        balance: debit.balance,
      })
    } catch {
      await addCredits(walletId, adsPackCost, 'refund', 'ads_pack_failed_refund', { model })
      throw new Error('Ads pack generation failed')
    }
  } catch {
    return NextResponse.json({ error: 'Something went wrong' }, { status: 500 })
  }
}
