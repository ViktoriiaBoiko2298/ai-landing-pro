import { NextRequest, NextResponse } from 'next/server'

import { ACCOUNT_SESSION_COOKIE, getUserFromSessionId } from '@/lib/account-store'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  try {
    const sessionId = req.cookies.get(ACCOUNT_SESSION_COOKIE)?.value
    const user = await getUserFromSessionId(sessionId)

    if (!user) {
      const response = NextResponse.json({ user: null })
      if (sessionId) {
        response.cookies.set({
          name: ACCOUNT_SESSION_COOKIE,
          value: '',
          path: '/',
          maxAge: 0,
        })
      }
      return response
    }

    return NextResponse.json({ user })
  } catch {
    return NextResponse.json(
      { error: 'Failed to fetch account session' },
      { status: 500 }
    )
  }
}
