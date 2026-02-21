import 'server-only'

import { randomBytes, randomUUID, scryptSync } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

export const ACCOUNT_SESSION_COOKIE = 'landing_account_session'

type StoredUser = {
  id: string
  email: string
  passwordHash: string
  passwordSalt: string
  createdAt: string
  subscriptionStatus: 'active' | 'canceled'
  subscriptionPlan?: string
  stripeCustomerId?: string
  stripeSubscriptionId?: string
  canceledAt?: string
}

type StoredSession = {
  id: string
  userId: string
  createdAt: string
  expiresAt: string
}

type SupportTicket = {
  id: string
  userId: string
  email: string
  message: string
  createdAt: string
  status: 'open'
}

type AccountStore = {
  users: StoredUser[]
  sessions: StoredSession[]
  projectsByUser: Record<string, unknown[]>
  supportTickets: SupportTicket[]
}

export type PublicUser = {
  id: string
  email: string
  createdAt: string
  subscriptionStatus: 'active' | 'canceled'
  subscriptionPlan?: string
  canceledAt?: string
}

const STORE_PATH = path.join(process.cwd(), 'data', 'account-store.json')
const STORE_DIR = path.dirname(STORE_PATH)
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30

let lock: Promise<void> = Promise.resolve()

function normalizeEmail(value: string) {
  return value.trim().toLowerCase()
}

function hashPassword(password: string, salt: string) {
  return scryptSync(password, salt, 64).toString('hex')
}

function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
    subscriptionStatus: user.subscriptionStatus,
    subscriptionPlan: user.subscriptionPlan,
    canceledAt: user.canceledAt,
  }
}

function createEmptyStore(): AccountStore {
  return {
    users: [],
    sessions: [],
    projectsByUser: {},
    supportTickets: [],
  }
}

async function withLock<T>(task: () => Promise<T>) {
  const previous = lock
  let release = () => {}
  lock = new Promise<void>((resolve) => {
    release = resolve
  })
  await previous
  try {
    return await task()
  } finally {
    release()
  }
}

function pruneExpiredSessions(store: AccountStore) {
  const now = Date.now()
  store.sessions = store.sessions.filter((session) => {
    const expiresAt = new Date(session.expiresAt).getTime()
    return Number.isFinite(expiresAt) && expiresAt > now
  })
}

async function loadStore() {
  await mkdir(STORE_DIR, { recursive: true })
  try {
    const raw = await readFile(STORE_PATH, 'utf8')
    const parsed = JSON.parse(raw) as Partial<AccountStore>
    const store: AccountStore = {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      projectsByUser:
        parsed.projectsByUser && typeof parsed.projectsByUser === 'object'
          ? parsed.projectsByUser
          : {},
      supportTickets: Array.isArray(parsed.supportTickets) ? parsed.supportTickets : [],
    }
    pruneExpiredSessions(store)
    return store
  } catch {
    return createEmptyStore()
  }
}

async function saveStore(store: AccountStore) {
  await mkdir(STORE_DIR, { recursive: true })
  await writeFile(STORE_PATH, JSON.stringify(store, null, 2), 'utf8')
}

export async function registerAccount(emailInput: string, passwordInput: string) {
  return withLock(async () => {
    const email = normalizeEmail(emailInput)
    const password = passwordInput.trim()

    if (!email || !email.includes('@')) {
      throw new Error('Invalid email')
    }
    if (password.length < 6) {
      throw new Error('Password should be at least 6 characters')
    }

    const store = await loadStore()
    const exists = store.users.some((user) => user.email === email)
    if (exists) {
      throw new Error('Email already registered')
    }

    const now = new Date().toISOString()
    const salt = randomBytes(16).toString('hex')
    const user: StoredUser = {
      id: randomUUID(),
      email,
      passwordSalt: salt,
      passwordHash: hashPassword(password, salt),
      createdAt: now,
      subscriptionStatus: 'canceled',
      subscriptionPlan: 'free',
    }
    store.users.push(user)
    await saveStore(store)
    return toPublicUser(user)
  })
}

export async function authenticateAccount(emailInput: string, passwordInput: string) {
  return withLock(async () => {
    const email = normalizeEmail(emailInput)
    const password = passwordInput.trim()
    const store = await loadStore()

    const user = store.users.find((entry) => entry.email === email)
    if (!user) return null

    const expectedHash = hashPassword(password, user.passwordSalt)
    if (expectedHash !== user.passwordHash) return null
    return toPublicUser(user)
  })
}

export async function createAccountSession(userId: string) {
  return withLock(async () => {
    const store = await loadStore()
    const userExists = store.users.some((user) => user.id === userId)
    if (!userExists) return null

    const sessionId = randomUUID()
    const now = Date.now()
    store.sessions.unshift({
      id: sessionId,
      userId,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
    })
    store.sessions = store.sessions.slice(0, 10000)
    await saveStore(store)
    return sessionId
  })
}

export async function getUserFromSessionId(sessionId: string | null | undefined) {
  if (!sessionId) return null
  return withLock(async () => {
    const store = await loadStore()
    const session = store.sessions.find((entry) => entry.id === sessionId)
    if (!session) return null

    const expiresAt = new Date(session.expiresAt).getTime()
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      store.sessions = store.sessions.filter((entry) => entry.id !== sessionId)
      await saveStore(store)
      return null
    }

    const user = store.users.find((entry) => entry.id === session.userId)
    if (!user) return null
    return toPublicUser(user)
  })
}

export async function destroySession(sessionId: string | null | undefined) {
  if (!sessionId) return
  await withLock(async () => {
    const store = await loadStore()
    const next = store.sessions.filter((entry) => entry.id !== sessionId)
    if (next.length !== store.sessions.length) {
      store.sessions = next
      await saveStore(store)
    }
  })
}

export async function getUserProjects(userId: string) {
  return withLock(async () => {
    const store = await loadStore()
    const projects = store.projectsByUser[userId]
    return Array.isArray(projects) ? projects : []
  })
}

export async function saveUserProjects(userId: string, projects: unknown[]) {
  return withLock(async () => {
    const store = await loadStore()
    store.projectsByUser[userId] = projects.slice(0, 120)
    await saveStore(store)
  })
}

export async function cancelUserSubscription(userId: string) {
  return withLock(async () => {
    const store = await loadStore()
    const user = store.users.find((entry) => entry.id === userId)
    if (!user) return null

    user.subscriptionStatus = 'canceled'
    user.subscriptionPlan = 'free'
    user.canceledAt = new Date().toISOString()
    await saveStore(store)
    return toPublicUser(user)
  })
}

export async function getUserBillingProfile(userId: string) {
  return withLock(async () => {
    const store = await loadStore()
    const user = store.users.find((entry) => entry.id === userId)
    if (!user) return null
    return {
      id: user.id,
      email: user.email,
      stripeCustomerId: user.stripeCustomerId ?? null,
      stripeSubscriptionId: user.stripeSubscriptionId ?? null,
      subscriptionStatus: user.subscriptionStatus,
      subscriptionPlan: user.subscriptionPlan ?? 'free',
    }
  })
}

export async function setUserStripeCustomerId(userId: string, stripeCustomerId: string) {
  return withLock(async () => {
    const store = await loadStore()
    const user = store.users.find((entry) => entry.id === userId)
    if (!user) return null
    user.stripeCustomerId = stripeCustomerId
    await saveStore(store)
    return toPublicUser(user)
  })
}

export async function activateUserSubscription(
  userId: string,
  subscriptionPlan: string,
  stripeCustomerId?: string | null,
  stripeSubscriptionId?: string | null
) {
  return withLock(async () => {
    const store = await loadStore()
    const user = store.users.find((entry) => entry.id === userId)
    if (!user) return null

    user.subscriptionStatus = 'active'
    user.subscriptionPlan = subscriptionPlan
    user.canceledAt = undefined
    if (stripeCustomerId) {
      user.stripeCustomerId = stripeCustomerId
    }
    if (stripeSubscriptionId) {
      user.stripeSubscriptionId = stripeSubscriptionId
    }
    await saveStore(store)
    return toPublicUser(user)
  })
}

export async function setUserSubscriptionByStripeCustomerId(
  stripeCustomerId: string,
  nextStatus: 'active' | 'canceled',
  subscriptionPlan?: string,
  stripeSubscriptionId?: string | null
) {
  return withLock(async () => {
    const store = await loadStore()
    const user = store.users.find((entry) => entry.stripeCustomerId === stripeCustomerId)
    if (!user) return null

    user.subscriptionStatus = nextStatus
    user.canceledAt = nextStatus === 'canceled' ? new Date().toISOString() : undefined
    if (subscriptionPlan) {
      user.subscriptionPlan = subscriptionPlan
    } else if (nextStatus === 'canceled') {
      user.subscriptionPlan = 'free'
    }
    if (stripeSubscriptionId !== undefined) {
      user.stripeSubscriptionId = stripeSubscriptionId ?? undefined
    }
    await saveStore(store)
    return toPublicUser(user)
  })
}

export async function createSupportRequest(userId: string, email: string, message: string) {
  return withLock(async () => {
    const store = await loadStore()
    store.supportTickets.unshift({
      id: randomUUID(),
      userId,
      email,
      message,
      createdAt: new Date().toISOString(),
      status: 'open',
    })
    store.supportTickets = store.supportTickets.slice(0, 10000)
    await saveStore(store)
  })
}
