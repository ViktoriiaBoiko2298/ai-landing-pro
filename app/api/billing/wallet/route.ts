import { NextRequest, NextResponse } from 'next/server'

import {
  CREDIT_PACKS,
  MODEL_CREDIT_COSTS,
  WALLET_COOKIE_NAME,
  isStripeCheckoutConfigured,
  isStripeSubscriptionsConfigured,
} from '@/lib/billing-config'
import { getWalletSnapshot } from '@/lib/credits-store'
import { resolveWalletIdentity } from '@/lib/wallet-identity'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  try {
    const identity = await resolveWalletIdentity(req)
    if (!identity.accountUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const walletId = identity.walletId

    const wallet = await getWalletSnapshot(walletId)

    const response = NextResponse.json({
      walletId,
      balance: wallet.balance,
      trialClaimed: wallet.trialClaimed,
      trialAvailable: wallet.trialAvailable,
      packs: CREDIT_PACKS,
      modelCosts: MODEL_CREDIT_COSTS,
      stripeCheckoutConfigured: isStripeCheckoutConfigured(),
      stripeSubscriptionsConfigured: isStripeSubscriptionsConfigured(),
    })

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
      { error: 'Failed to get wallet' },
      { status: 500 }
    )
  }
}
