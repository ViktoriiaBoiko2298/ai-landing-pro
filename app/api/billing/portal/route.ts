import { NextRequest, NextResponse } from 'next/server'

import { ACCOUNT_SESSION_COOKIE, getUserBillingProfile, getUserFromSessionId } from '@/lib/account-store'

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
      return NextResponse.json({ error: 'Stripe is not configured' }, { status: 500 })
    }

    const sessionId = req.cookies.get(ACCOUNT_SESSION_COOKIE)?.value
    const user = await getUserFromSessionId(sessionId)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const profile = await getUserBillingProfile(user.id)
    if (!profile) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    if (!profile.stripeCustomerId) {
      return NextResponse.json({ error: 'No Stripe customer for this account yet' }, { status: 400 })
    }

    const baseUrl = resolveBaseUrl(req)
    if (!baseUrl) {
      return NextResponse.json({ error: 'Cannot resolve app URL for portal' }, { status: 500 })
    }

    const params = new URLSearchParams()
    params.set('customer', profile.stripeCustomerId)
    params.set('return_url', `${baseUrl}/`)

    const stripeResponse = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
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
          : 'Stripe billing portal failed'
      return NextResponse.json({ error: errorMessage }, { status: 500 })
    }

    const url = typeof stripePayload.url === 'string' ? stripePayload.url : ''
    if (!url) {
      return NextResponse.json({ error: 'Stripe did not return portal url' }, { status: 500 })
    }

    return NextResponse.json({ url })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to open billing portal' },
      { status: 500 }
    )
  }
}
