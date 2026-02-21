import 'server-only'

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

import { INITIAL_FREE_CREDITS, TRIAL_CREDITS } from '@/lib/billing-config'

type WalletRecord = {
  balance: number
  createdAt: string
  updatedAt: string
}

type CreditTransactionType = 'grant' | 'purchase' | 'usage' | 'refund'

type CreditTransaction = {
  id: string
  walletId: string
  type: CreditTransactionType
  credits: number
  createdAt: string
  source: string
  metadata?: Record<string, string | number | boolean>
}

type CreditsStore = {
  wallets: Record<string, WalletRecord>
  transactions: CreditTransaction[]
  processedCheckoutSessions: string[]
}

const STORE_PATH = path.join(process.cwd(), 'data', 'credits-store.json')
const STORE_DIR = path.dirname(STORE_PATH)
const MAX_TRANSACTIONS = 4000
const MAX_PROCESSED_SESSIONS = 2000

let lock: Promise<void> = Promise.resolve()

function createEmptyStore(): CreditsStore {
  return {
    wallets: {},
    transactions: [],
    processedCheckoutSessions: [],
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

async function loadStore() {
  await mkdir(STORE_DIR, { recursive: true })
  try {
    const raw = await readFile(STORE_PATH, 'utf8')
    const parsed = JSON.parse(raw) as Partial<CreditsStore>
    return {
      wallets: parsed.wallets && typeof parsed.wallets === 'object' ? parsed.wallets : {},
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      processedCheckoutSessions: Array.isArray(parsed.processedCheckoutSessions)
        ? parsed.processedCheckoutSessions
        : [],
    } satisfies CreditsStore
  } catch {
    return createEmptyStore()
  }
}

async function saveStore(store: CreditsStore) {
  await mkdir(STORE_DIR, { recursive: true })
  await writeFile(STORE_PATH, JSON.stringify(store, null, 2), 'utf8')
}

function ensureWallet(store: CreditsStore, walletId: string) {
  const now = new Date().toISOString()
  const existing = store.wallets[walletId]
  if (existing) return { created: false, wallet: existing }

  const wallet: WalletRecord = {
    balance: INITIAL_FREE_CREDITS,
    createdAt: now,
    updatedAt: now,
  }
  store.wallets[walletId] = wallet
  store.transactions.unshift({
    id: randomUUID(),
    walletId,
    type: 'grant',
    credits: INITIAL_FREE_CREDITS,
    createdAt: now,
    source: 'welcome_bonus',
  })
  store.transactions = store.transactions.slice(0, MAX_TRANSACTIONS)
  return { created: true, wallet }
}

function appendTransaction(
  store: CreditsStore,
  walletId: string,
  type: CreditTransactionType,
  credits: number,
  source: string,
  metadata?: Record<string, string | number | boolean>
) {
  store.transactions.unshift({
    id: randomUUID(),
    walletId,
    type,
    credits,
    createdAt: new Date().toISOString(),
    source,
    metadata,
  })
  store.transactions = store.transactions.slice(0, MAX_TRANSACTIONS)
}

function walletHasSource(store: CreditsStore, walletId: string, source: string) {
  return store.transactions.some((entry) => entry.walletId === walletId && entry.source === source)
}

export async function getWalletSnapshot(walletId: string) {
  return withLock(async () => {
    const store = await loadStore()
    const { created, wallet } = ensureWallet(store, walletId)
    if (created) {
      await saveStore(store)
    }
    const recentTransactions = store.transactions.filter((entry) => entry.walletId === walletId).slice(0, 15)
    const trialClaimed = walletHasSource(store, walletId, 'trial_bonus')
    const trialUsed = walletHasSource(store, walletId, 'trial_bonus_use')
    return {
      balance: wallet.balance,
      createdAt: wallet.createdAt,
      updatedAt: wallet.updatedAt,
      trialClaimed,
      trialAvailable: trialClaimed && !trialUsed,
      transactions: recentTransactions,
    }
  })
}

export async function spendCredits(
  walletId: string,
  credits: number,
  source: string,
  metadata?: Record<string, string | number | boolean>
) {
  return withLock(async () => {
    const store = await loadStore()
    const { wallet } = ensureWallet(store, walletId)

    const hasTrialGrant = walletHasSource(store, walletId, 'trial_bonus')
    const hasTrialUse = walletHasSource(store, walletId, 'trial_bonus_use')
    if (hasTrialGrant && !hasTrialUse && wallet.balance >= TRIAL_CREDITS) {
      wallet.balance -= TRIAL_CREDITS
      wallet.updatedAt = new Date().toISOString()
      appendTransaction(store, walletId, 'usage', -TRIAL_CREDITS, 'trial_bonus_use', {
        requestedCredits: credits,
        ...metadata,
      })
      await saveStore(store)
      return { ok: true as const, balance: wallet.balance, trialApplied: true as const }
    }

    if (wallet.balance < credits) {
      return { ok: false as const, balance: wallet.balance }
    }

    wallet.balance -= credits
    wallet.updatedAt = new Date().toISOString()
    appendTransaction(store, walletId, 'usage', -Math.abs(credits), source, metadata)
    await saveStore(store)
    return { ok: true as const, balance: wallet.balance, trialApplied: false as const }
  })
}

export async function addCredits(
  walletId: string,
  credits: number,
  type: 'purchase' | 'refund' | 'grant',
  source: string,
  metadata?: Record<string, string | number | boolean>
) {
  return withLock(async () => {
    const store = await loadStore()
    const { wallet } = ensureWallet(store, walletId)
    wallet.balance += Math.abs(credits)
    wallet.updatedAt = new Date().toISOString()
    appendTransaction(store, walletId, type, Math.abs(credits), source, metadata)
    await saveStore(store)
    return { balance: wallet.balance }
  })
}

export async function applyCheckoutCredits(
  walletId: string,
  checkoutSessionId: string,
  credits: number,
  metadata?: Record<string, string | number | boolean>
) {
  return withLock(async () => {
    const store = await loadStore()
    const { wallet } = ensureWallet(store, walletId)

    if (store.processedCheckoutSessions.includes(checkoutSessionId)) {
      return { applied: false as const, balance: wallet.balance }
    }

    wallet.balance += Math.abs(credits)
    wallet.updatedAt = new Date().toISOString()
    appendTransaction(store, walletId, 'purchase', Math.abs(credits), 'stripe_checkout', metadata)
    store.processedCheckoutSessions.unshift(checkoutSessionId)
    store.processedCheckoutSessions = store.processedCheckoutSessions.slice(0, MAX_PROCESSED_SESSIONS)
    await saveStore(store)
    return { applied: true as const, balance: wallet.balance }
  })
}

export async function claimTrialCredits(walletId: string) {
  return withLock(async () => {
    const store = await loadStore()
    const { wallet } = ensureWallet(store, walletId)

    if (walletHasSource(store, walletId, 'trial_bonus')) {
      return { claimed: false as const, balance: wallet.balance }
    }

    wallet.balance += TRIAL_CREDITS
    wallet.updatedAt = new Date().toISOString()
    appendTransaction(store, walletId, 'grant', TRIAL_CREDITS, 'trial_bonus')
    await saveStore(store)
    return { claimed: true as const, balance: wallet.balance }
  })
}
