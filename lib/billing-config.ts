export type BillingPackId = 'starter' | 'growth' | 'scale'
export type SubscriptionPlanId = 'starter' | 'growth' | 'scale'

export type CreditPack = {
  id: BillingPackId
  credits: number
  amountUsdCents: number
  label: string
}

export type SubscriptionPlan = {
  id: SubscriptionPlanId
  label: string
  amountUsdCents: number
  monthlyCredits: number
}

export const WALLET_COOKIE_NAME = 'landing_wallet_id'
export const INITIAL_FREE_CREDITS = 6
export const TRIAL_CREDITS = 1
export const DEFAULT_GENERATION_COST = 2
export const DEFAULT_ADS_PACK_COST = 2

export const MODEL_CREDIT_COSTS: Record<string, number> = {
  'gpt-4o-mini': 1,
  'gpt-4.1-mini': 1,
  'gpt-4.1': 2,
  'gpt-4.5': 3,
  'gpt-5': 4,
  'gpt-5.1': 5,
  'gpt-5.2': 6,
}

export const CREDIT_PACKS: CreditPack[] = [
  { id: 'starter', credits: 30, amountUsdCents: 899, label: 'Starter' },
  { id: 'growth', credits: 80, amountUsdCents: 1999, label: 'Growth' },
  { id: 'scale', credits: 200, amountUsdCents: 3999, label: 'Scale' },
]

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  { id: 'starter', label: 'Starter', amountUsdCents: 899, monthlyCredits: 35 },
  { id: 'growth', label: 'Growth', amountUsdCents: 1999, monthlyCredits: 95 },
  { id: 'scale', label: 'Scale', amountUsdCents: 3999, monthlyCredits: 260 },
]

const SUBSCRIPTION_PRICE_ENV_KEYS: Record<SubscriptionPlanId, string> = {
  starter: 'STRIPE_PRICE_STARTER_MONTHLY',
  growth: 'STRIPE_PRICE_GROWTH_MONTHLY',
  scale: 'STRIPE_PRICE_SCALE_MONTHLY',
}

export function getGenerationCost(model: string) {
  const normalized = typeof model === 'string' ? model.trim() : ''
  if (!normalized) return DEFAULT_GENERATION_COST
  return MODEL_CREDIT_COSTS[normalized] ?? DEFAULT_GENERATION_COST
}

export function getAdsPackCost(model: string) {
  const generationCost = getGenerationCost(model)
  return Math.max(DEFAULT_ADS_PACK_COST, Math.ceil(generationCost / 2))
}

export function getPackById(packId: string) {
  return CREDIT_PACKS.find((pack) => pack.id === packId) ?? null
}

export function getSubscriptionPlanById(planId: string) {
  return SUBSCRIPTION_PLANS.find((plan) => plan.id === planId) ?? null
}

export function getSubscriptionPriceIdFromEnv(planId: SubscriptionPlanId) {
  const key = SUBSCRIPTION_PRICE_ENV_KEYS[planId]
  const value = process.env[key]
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

export function isStripeCheckoutConfigured() {
  return typeof process.env.STRIPE_SECRET_KEY === 'string' && process.env.STRIPE_SECRET_KEY.trim().length > 0
}

export function isStripeSubscriptionsConfigured() {
  if (!isStripeCheckoutConfigured()) return false
  return (Object.keys(SUBSCRIPTION_PRICE_ENV_KEYS) as SubscriptionPlanId[]).every(
    (planId) => Boolean(getSubscriptionPriceIdFromEnv(planId))
  )
}

export function getSubscriptionPlanIdByPriceId(priceId: string | null | undefined): SubscriptionPlanId | null {
  if (!priceId) return null
  const normalized = priceId.trim()
  if (!normalized) return null

  for (const planId of Object.keys(SUBSCRIPTION_PRICE_ENV_KEYS) as SubscriptionPlanId[]) {
    const configured = getSubscriptionPriceIdFromEnv(planId)
    if (configured && configured === normalized) {
      return planId
    }
  }
  return null
}

export function createWalletId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function normalizeWalletId(value: string | null | undefined) {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  if (!/^[a-zA-Z0-9_-]{8,}$/.test(trimmed)) return null
  return trimmed
}
