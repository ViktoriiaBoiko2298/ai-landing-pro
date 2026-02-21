import { NextRequest, NextResponse } from 'next/server'

import { ACCOUNT_SESSION_COOKIE, cancelUserSubscription, getUserFromSessionId } from '@/lib/account-store'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const sessionId = req.cookies.get(ACCOUNT_SESSION_COOKIE)?.value
    const user = await getUserFromSessionId(sessionId)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const updated = await cancelUserSubscription(user.id)
    if (!updated) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    return NextResponse.json({ user: updated })
  } catch {
    return NextResponse.json(
      { error: 'Failed to cancel subscription' },
      { status: 500 }
    )
  }
}
