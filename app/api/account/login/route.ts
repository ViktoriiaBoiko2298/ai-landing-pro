import { NextRequest, NextResponse } from 'next/server'

import {
  ACCOUNT_SESSION_COOKIE,
  authenticateAccount,
  createAccountSession,
} from '@/lib/account-store'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const payload = (await req.json().catch(() => ({}))) as {
      email?: string
      password?: string
    }

    const email = typeof payload.email === 'string' ? payload.email : ''
    const password = typeof payload.password === 'string' ? payload.password : ''

    const user = await authenticateAccount(email, password)
    if (!user) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      )
    }

    const sessionId = await createAccountSession(user.id)
    if (!sessionId) {
      return NextResponse.json(
        { error: 'Failed to create session' },
        { status: 500 }
      )
    }

    const response = NextResponse.json({ user })
    response.cookies.set({
      name: ACCOUNT_SESSION_COOKIE,
      value: sessionId,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    })
    return response
  } catch {
    return NextResponse.json(
      { error: 'Failed to login' },
      { status: 500 }
    )
  }
}
