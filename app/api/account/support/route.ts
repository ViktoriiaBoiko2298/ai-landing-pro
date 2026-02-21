import { NextRequest, NextResponse } from 'next/server'

import { ACCOUNT_SESSION_COOKIE, createSupportRequest, getUserFromSessionId } from '@/lib/account-store'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const sessionId = req.cookies.get(ACCOUNT_SESSION_COOKIE)?.value
    const user = await getUserFromSessionId(sessionId)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const payload = (await req.json().catch(() => ({}))) as { message?: string }
    const message = typeof payload.message === 'string' ? payload.message.trim() : ''
    if (!message || message.length < 10) {
      return NextResponse.json(
        { error: 'Message should be at least 10 characters' },
        { status: 400 }
      )
    }

    await createSupportRequest(user.id, user.email, message)
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json(
      { error: 'Failed to send support request' },
      { status: 500 }
    )
  }
}
