import 'server-only'

import { NextRequest } from 'next/server'

import { ACCOUNT_SESSION_COOKIE, getUserFromSessionId } from '@/lib/account-store'
import { createWalletId, normalizeWalletId, WALLET_COOKIE_NAME } from '@/lib/billing-config'

export async function resolveWalletIdentity(req: NextRequest) {
  const sessionId = req.cookies.get(ACCOUNT_SESSION_COOKIE)?.value
  const accountUser = await getUserFromSessionId(sessionId)
  if (accountUser) {
    return {
      walletId: `acct_${accountUser.id}`,
      shouldSetWalletCookie: false,
      accountUser,
    }
  }

  const cookieWallet = normalizeWalletId(req.cookies.get(WALLET_COOKIE_NAME)?.value)
  return {
    walletId: cookieWallet ?? createWalletId(),
    shouldSetWalletCookie: !cookieWallet,
    accountUser: null,
  }
}
