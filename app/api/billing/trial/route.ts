import { NextRequest, NextResponse } from 'next/server'

import { WALLET_COOKIE_NAME } from '@/lib/billing-config'
import { claimTrialCredits, getWalletSnapshot } from '@/lib/credits-store'
import { resolveWalletIdentity } from '@/lib/wallet-identity'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const identity = await resolveWalletIdentity(req)
    if (!identity.accountUser) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }
    const walletId = identity.walletId

    await getWalletSnapshot(walletId)
    const trial = await claimTrialCredits(walletId)

    const response = NextResponse.json({
      claimed: trial.claimed,
      balance: trial.balance,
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
      { error: 'Failed to claim trial credits' },
      { status: 500 }
    )
  }
}
