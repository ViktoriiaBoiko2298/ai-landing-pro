import { NextRequest, NextResponse } from 'next/server'

import {
  getPackById,
  WALLET_COOKIE_NAME,
} from '@/lib/billing-config'
import { getWalletSnapshot } from '@/lib/credits-store'
import { resolveWalletIdentity } from '@/lib/wallet-identity'

export const runtime = 'nodejs'

function resolveBaseUrl(req: NextRequest) {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (fromEnv) return fromEnv

  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  if (!host) return null
  const proto = req.headers.get('x-forwarded-proto') ?? (host.includes('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}

export async function POST(req: NextRequest) {
  try {
    const secretKey = process.env.STRIPE_SECRET_KEY
    if (!secretKey) {
      return NextResponse.json(
        { error: 'Stripe is not configured' },
        { status: 500 }
      )
    }

    const payload = (await req.json().catch(() => ({}))) as { packId?: string }
    const packId = typeof payload.packId === 'string' ? payload.packId : ''
    const pack = getPackById(packId)
    if (!pack) {
      return NextResponse.json(
        { error: 'Invalid pack selected' },
        { status: 400 }
      )
    }

    const identity = await resolveWalletIdentity(req)
    if (!identity.accountUser) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }
    const walletId = identity.walletId
    await getWalletSnapshot(walletId)

    const baseUrl = resolveBaseUrl(req)
    if (!baseUrl) {
      return NextResponse.json(
        { error: 'Cannot resolve app URL for checkout' },
        { status: 500 }
      )
    }

    const params = new URLSearchParams()
    params.set('mode', 'payment')
    params.set('success_url', `${baseUrl}/?billing=success`)
    params.set('cancel_url', `${baseUrl}/?billing=cancel`)
    params.set('client_reference_id', walletId)
    params.set('metadata[walletId]', walletId)
    params.set('metadata[credits]', String(pack.credits))
    params.set('metadata[packId]', pack.id)
    params.set('line_items[0][quantity]', '1')
    params.set('line_items[0][price_data][currency]', 'usd')
    params.set('line_items[0][price_data][unit_amount]', String(pack.amountUsdCents))
    params.set('line_items[0][price_data][product_data][name]', `${pack.label} credits pack`)
    params.set(
      'line_items[0][price_data][product_data][description]',
      `${pack.credits} credits for AI Landing Generator`
    )

    const stripeResponse = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
      cache: 'no-store',
    })

    const stripePayload = (await stripeResponse.json().catch(() => ({}))) as Record<string, unknown>
    if (!stripeResponse.ok) {
      const errorMessage =
        typeof stripePayload.error === 'object' &&
        stripePayload.error &&
        typeof (stripePayload.error as Record<string, unknown>).message === 'string'
          ? ((stripePayload.error as Record<string, unknown>).message as string)
          : 'Stripe checkout session failed'

      return NextResponse.json(
        { error: errorMessage },
        { status: 500 }
      )
    }

    const checkoutUrl = typeof stripePayload.url === 'string' ? stripePayload.url : ''
    if (!checkoutUrl) {
      return NextResponse.json(
        { error: 'Stripe did not return checkout url' },
        { status: 500 }
      )
    }

    const response = NextResponse.json({ url: checkoutUrl })
    if (identity.shouldSetWalletCookie) {
      response.cookies.set({
        name: WALLET_COOKIE_NAME,
        value: walletId,
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
      })
    }
    return response
  } catch {
    return NextResponse.json(
      { error: 'Failed to start checkout' },
      { status: 500 }
    )
  }
}
