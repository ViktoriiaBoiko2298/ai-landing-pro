import { NextRequest, NextResponse } from 'next/server'

import { ACCOUNT_SESSION_COOKIE, getUserBillingProfile, getUserFromSessionId, setUserStripeCustomerId } from '@/lib/account-store'
import { getSubscriptionPlanById, getSubscriptionPriceIdFromEnv, type SubscriptionPlanId } from '@/lib/billing-config'

export const runtime = 'nodejs'

function resolveBaseUrl(req: NextRequest) {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (fromEnv) return fromEnv

  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  if (!host) return null
  const proto = req.headers.get('x-forwarded-proto') ?? (host.includes('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}

async function ensureStripeCustomerId(secretKey: string, userId: string, email: string, currentCustomerId: string | null) {
  if (currentCustomerId) return currentCustomerId

  const params = new URLSearchParams()
  params.set('email', email)
  params.set('metadata[userId]', userId)

  const response = await fetch('https://api.stripe.com/v1/customers', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
    cache: 'no-store',
  })

  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>
  if (!response.ok) {
    const errorMessage =
      typeof payload.error === 'object' &&
      payload.error &&
      typeof (payload.error as Record<string, unknown>).message === 'string'
        ? ((payload.error as Record<string, unknown>).message as string)
        : 'Failed to create Stripe customer'
    throw new Error(errorMessage)
  }

  const customerId = typeof payload.id === 'string' ? payload.id : ''
  if (!customerId) {
    throw new Error('Stripe customer id is missing')
  }

  await setUserStripeCustomerId(userId, customerId)
  return customerId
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

    const payload = (await req.json().catch(() => ({}))) as { planId?: string }
    const requestedPlanId = typeof payload.planId === 'string' ? payload.planId : ''
    const plan = getSubscriptionPlanById(requestedPlanId)
    if (!plan) {
      return NextResponse.json({ error: 'Invalid subscription plan' }, { status: 400 })
    }

    const stripePriceId = getSubscriptionPriceIdFromEnv(plan.id as SubscriptionPlanId)
    if (!stripePriceId) {
      return NextResponse.json({ error: 'Price is not configured for selected plan' }, { status: 500 })
    }

    const profile = await getUserBillingProfile(user.id)
    if (!profile) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const customerId = await ensureStripeCustomerId(secretKey, user.id, user.email, profile.stripeCustomerId)

    const baseUrl = resolveBaseUrl(req)
    if (!baseUrl) {
      return NextResponse.json({ error: 'Cannot resolve app URL for checkout' }, { status: 500 })
    }

    const params = new URLSearchParams()
    params.set('mode', 'subscription')
    params.set('customer', customerId)
    params.set('success_url', `${baseUrl}/?billing=success`)
    params.set('cancel_url', `${baseUrl}/?billing=cancel`)
    params.set('line_items[0][price]', stripePriceId)
    params.set('line_items[0][quantity]', '1')
    params.set('metadata[userId]', user.id)
    params.set('metadata[planId]', plan.id)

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
          : 'Stripe subscription checkout failed'
      return NextResponse.json({ error: errorMessage }, { status: 500 })
    }

    const url = typeof stripePayload.url === 'string' ? stripePayload.url : ''
    if (!url) {
      return NextResponse.json({ error: 'Stripe did not return checkout url' }, { status: 500 })
    }

    return NextResponse.json({ url })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to start subscription checkout' },
      { status: 500 }
    )
  }
}
