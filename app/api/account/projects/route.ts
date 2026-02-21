import { NextRequest, NextResponse } from 'next/server'

import { ACCOUNT_SESSION_COOKIE, getUserFromSessionId, getUserProjects, saveUserProjects } from '@/lib/account-store'

export const runtime = 'nodejs'

async function getAuthorizedUser(req: NextRequest) {
  const sessionId = req.cookies.get(ACCOUNT_SESSION_COOKIE)?.value
  return getUserFromSessionId(sessionId)
}

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthorizedUser(req)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const projects = await getUserProjects(user.id)
    return NextResponse.json({ projects })
  } catch {
    return NextResponse.json(
      { error: 'Failed to load projects' },
      { status: 500 }
    )
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getAuthorizedUser(req)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const payload = (await req.json().catch(() => ({}))) as { projects?: unknown }
    const projects = Array.isArray(payload.projects) ? payload.projects.slice(0, 120) : []
    await saveUserProjects(user.id, projects)
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json(
      { error: 'Failed to save projects' },
      { status: 500 }
    )
  }
}
