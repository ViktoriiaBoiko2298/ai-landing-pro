import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'

export const metadata: Metadata = {
  title: 'Terms of Service | AI Landing Generator',
  description: 'Terms of Service for AI Landing Generator.',
}

type PolicyLang = 'en' | 'uk' | 'ru'

const termsCopy: Record<
  PolicyLang,
  {
    back: string
    title: string
    effectiveDate: string
    sections: Array<{ title: string; body: string }>
  }
> = {
  en: {
    back: 'Back to app',
    title: 'Terms of Service',
    effectiveDate: 'Effective date: February 21, 2026',
    sections: [
      {
        title: '1. Service usage',
        body: 'AI Landing Generator provides tools for creating landing-page copy. You are responsible for all content generated or published under your account.',
      },
      {
        title: '2. Accounts',
        body: 'You must provide accurate account information and keep your credentials secure. You are responsible for activity under your account.',
      },
      {
        title: '3. Credits and subscriptions',
        body: 'Generations consume credits based on selected model cost. Subscription and one-time credit purchases are billed via Stripe according to selected plan pricing.',
      },
      {
        title: '4. Prohibited use',
        body: 'You may not use the service for illegal activity, abuse, fraud, unauthorized access attempts, or content that violates applicable law.',
      },
      {
        title: '5. Availability and changes',
        body: 'We may update, suspend, or discontinue features at any time. We aim for high availability but do not guarantee uninterrupted service.',
      },
      {
        title: '6. Limitation of liability',
        body: 'The service is provided “as is” to the maximum extent permitted by law. We are not liable for indirect, incidental, or consequential damages from usage of generated content.',
      },
    ],
  },
  uk: {
    back: 'Повернутись в застосунок',
    title: 'Умови користування',
    effectiveDate: 'Дата набуття чинності: 21 лютого 2026',
    sections: [
      {
        title: '1. Використання сервісу',
        body: 'AI Landing Generator надає інструменти для створення текстів лендингу. Ви несете відповідальність за весь контент, який генеруєте або публікуєте під своїм акаунтом.',
      },
      {
        title: '2. Акаунти',
        body: 'Ви повинні надавати коректну інформацію акаунта та зберігати безпеку ваших облікових даних. Ви відповідаєте за дії у своєму акаунті.',
      },
      {
        title: '3. Кредити та підписки',
        body: 'Генерації витрачають кредити відповідно до вартості обраної моделі. Підписка та разові покупки кредитів оплачуються через Stripe згідно з обраним тарифом.',
      },
      {
        title: '4. Заборонене використання',
        body: 'Ви не можете використовувати сервіс для незаконної діяльності, зловживань, шахрайства, спроб несанкціонованого доступу або контенту, що порушує чинне законодавство.',
      },
      {
        title: '5. Доступність та зміни',
        body: 'Ми можемо оновлювати, призупиняти або припиняти окремі функції у будь-який час. Ми прагнемо високої доступності, але не гарантуємо безперервну роботу сервісу.',
      },
      {
        title: '6. Обмеження відповідальності',
        body: 'Сервіс надається «як є» у максимально дозволених законом межах. Ми не несемо відповідальності за непрямі, випадкові або наслідкові збитки від використання згенерованого контенту.',
      },
    ],
  },
  ru: {
    back: 'Вернуться в приложение',
    title: 'Условия использования',
    effectiveDate: 'Дата вступления в силу: 21 февраля 2026',
    sections: [
      {
        title: '1. Использование сервиса',
        body: 'AI Landing Generator предоставляет инструменты для создания текстов лендинга. Вы несете ответственность за весь контент, который генерируете или публикуете под своим аккаунтом.',
      },
      {
        title: '2. Аккаунты',
        body: 'Вы должны предоставлять корректные данные аккаунта и обеспечивать безопасность ваших учетных данных. Вы отвечаете за действия в своем аккаунте.',
      },
      {
        title: '3. Кредиты и подписки',
        body: 'Генерации расходуют кредиты в зависимости от стоимости выбранной модели. Подписка и разовые покупки кредитов оплачиваются через Stripe согласно выбранному тарифу.',
      },
      {
        title: '4. Запрещенное использование',
        body: 'Вы не можете использовать сервис для незаконной деятельности, злоупотреблений, мошенничества, попыток несанкционированного доступа или контента, нарушающего применимое законодательство.',
      },
      {
        title: '5. Доступность и изменения',
        body: 'Мы можем обновлять, приостанавливать или прекращать отдельные функции в любое время. Мы стремимся к высокой доступности, но не гарантируем бесперебойную работу сервиса.',
      },
      {
        title: '6. Ограничение ответственности',
        body: 'Сервис предоставляется «как есть» в максимально допустимых законом пределах. Мы не несем ответственности за косвенные, случайные или последующие убытки от использования сгенерированного контента.',
      },
    ],
  },
}

function resolvePolicyLanguage(raw: string | undefined): PolicyLang {
  if (raw === 'uk' || raw === 'ru' || raw === 'en') return raw
  return 'en'
}

export default async function TermsOfServicePage() {
  const cookieStore = await cookies()
  const lang = resolvePolicyLanguage(cookieStore.get('ui_language')?.value)
  const copy = termsCopy[lang]

  return (
    <div className="min-h-screen px-4 py-8 text-slate-100 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-4xl rounded-3xl border border-white/12 bg-black/30 p-6 shadow-[0_22px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-10">
        <Link
          href="/"
          className="inline-flex rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          {copy.back}
        </Link>

        <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">{copy.title}</h1>
        <p className="mt-2 text-sm text-slate-400">{copy.effectiveDate}</p>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-200">
          {copy.sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-lg font-semibold text-white">{section.title}</h2>
              <p className="mt-2">{section.body}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
