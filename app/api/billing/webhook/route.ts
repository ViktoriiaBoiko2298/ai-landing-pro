import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'

import { activateUserSubscription, setUserSubscriptionByStripeCustomerId } from '@/lib/account-store'
import { getSubscriptionPlanIdByPriceId, normalizeWalletId } from '@/lib/billing-config'
import { applyCheckoutCredits } from '@/lib/credits-store'

export const runtime = 'nodejs'

type StripeCheckoutSession = {
  id?: string
  mode?: string
  customer?: string | null
  subscription?: string | null
  client_reference_id?: string | null
  payment_status?: string
  amount_total?: number
  currency?: string
  metadata?: {
    userId?: string
    planId?: string
    walletId?: string
    credits?: string
    packId?: string
  }
}

type StripeSubscriptionItem = {
  price?: {
    id?: string
  }
}

type StripeSubscriptionPayload = {
  id?: string
  customer?: string | null
  status?: string
  items?: {
    data?: StripeSubscriptionItem[]
  }
}

type StripeEvent = {
  type?: string
  data?: {
    object?: StripeCheckoutSession | StripeSubscriptionPayload
  }
}

function secureCompareHex(a: string, b: string) {
  const left = Buffer.from(a, 'hex')
  const right = Buffer.from(b, 'hex')
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

function verifyStripeSignature(payload: string, signatureHeader: string, secret: string) {
  const items = signatureHeader.split(',').map((item) => item.trim())
  const timestamp = items.find((item) => item.startsWith('t='))?.slice(2)
  const signatures = items
    .filter((item) => item.startsWith('v1='))
    .map((item) => item.slice(3))
    .filter(Boolean)

  if (!timestamp || signatures.length === 0) return false

  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp))
  if (!Number.isFinite(age) || age > 60 * 10) return false

  const signedPayload = `${timestamp}.${payload}`
  const expected = createHmac('sha256', secret).update(signedPayload, 'utf8').digest('hex')
  return signatures.some((signature) => secureCompareHex(expected, signature))
}

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    return NextResponse.json(
      { error: 'Stripe webhook secret is missing' },
      { status: 500 }
    )
  }

  const signatureHeader = req.headers.get('stripe-signature')
  if (!signatureHeader) {
    return NextResponse.json(
      { error: 'Missing stripe-signature header' },
      { status: 400 }
    )
  }

  const payload = await req.text()
  const valid = verifyStripeSignature(payload, signatureHeader, webhookSecret)
  if (!valid) {
    return NextResponse.json(
      { error: 'Invalid webhook signature' },
      { status: 400 }
    )
  }

  try {
    const event = JSON.parse(payload) as StripeEvent
    const type = typeof event.type === 'string' ? event.type : ''

    if (type === 'customer.subscription.updated' || type === 'customer.subscription.deleted') {
      const subscription = (event.data?.object ?? {}) as StripeSubscriptionPayload
      const customerId = typeof subscription.customer === 'string' ? subscription.customer : ''
      if (!customerId) return NextResponse.json({ received: true })

      const stripeStatus = typeof subscription.status === 'string' ? subscription.status : ''
      const nextStatus =
        type === 'customer.subscription.deleted' || ['canceled', 'incomplete_expired', 'unpaid'].includes(stripeStatus)
          ? 'canceled'
          : 'active'

      const firstPriceId =
        subscription.items?.data?.[0]?.price?.id && typeof subscription.items.data[0].price?.id === 'string'
          ? (subscription.items.data[0].price?.id as string)
          : null
      const planId = getSubscriptionPlanIdByPriceId(firstPriceId)
      const subscriptionId = typeof subscription.id === 'string' ? subscription.id : null

      await setUserSubscriptionByStripeCustomerId(
        customerId,
        nextStatus,
        planId ?? undefined,
        subscriptionId
      )
      return NextResponse.json({ received: true })
    }

    if (type !== 'checkout.session.completed' && type !== 'checkout.session.async_payment_succeeded') {
      return NextResponse.json({ received: true })
    }

    const session = (event.data?.object ?? {}) as StripeCheckoutSession
    const sessionId = typeof session.id === 'string' ? session.id : ''
    const paymentStatus = typeof session.payment_status === 'string' ? session.payment_status : ''
    if (!sessionId || (paymentStatus && paymentStatus !== 'paid')) {
      return NextResponse.json({ received: true })
    }

    const metadata = session?.metadata
    const mode = typeof session.mode === 'string' ? session.mode : ''

    if (mode === 'subscription') {
      const userId = typeof metadata?.userId === 'string' ? metadata.userId : ''
      const customerId = typeof session.customer === 'string' ? session.customer : null
      const subscriptionId = typeof session.subscription === 'string' ? session.subscription : null
      const planId = typeof metadata?.planId === 'string' ? metadata.planId : 'starter'
      if (!userId || !customerId) {
        return NextResponse.json({ received: true })
      }

      await activateUserSubscription(userId, planId, customerId, subscriptionId)
      return NextResponse.json({ received: true })
    }

    const metadataWalletId = normalizeWalletId(metadata?.walletId ?? null)
    const referenceWalletId = normalizeWalletId(session?.client_reference_id ?? null)
    const walletId = metadataWalletId ?? referenceWalletId
    const credits = Number(metadata?.credits ?? 0)

    if (!walletId || !Number.isFinite(credits) || credits <= 0) {
      return NextResponse.json({ received: true })
    }

    await applyCheckoutCredits(walletId, sessionId, Math.floor(credits), {
      packId: metadata?.packId ?? 'unknown',
      amountTotal: session?.amount_total ?? 0,
      currency: session?.currency ?? 'usd',
    })

    return NextResponse.json({ received: true })
  } catch {
    return NextResponse.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    )
  }
}
