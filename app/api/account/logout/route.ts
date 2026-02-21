import { NextRequest, NextResponse } from 'next/server'

import { ACCOUNT_SESSION_COOKIE, destroySession } from '@/lib/account-store'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const sessionId = req.cookies.get(ACCOUNT_SESSION_COOKIE)?.value
    await destroySession(sessionId)

    const response = NextResponse.json({ ok: true })
    response.cookies.set({
      name: ACCOUNT_SESSION_COOKIE,
      value: '',
      path: '/',
      maxAge: 0,
    })
    return response
  } catch {
    return NextResponse.json(
      { error: 'Failed to logout' },
      { status: 500 }
    )
  }
}
