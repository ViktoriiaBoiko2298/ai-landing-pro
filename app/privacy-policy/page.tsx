import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'

export const metadata: Metadata = {
  title: 'Privacy Policy | AI Landing Generator',
  description: 'Privacy Policy for AI Landing Generator.',
}

type PolicyLang = 'en' | 'uk' | 'ru'

const privacyCopy: Record<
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
    title: 'Privacy Policy',
    effectiveDate: 'Effective date: February 21, 2026',
    sections: [
      {
        title: '1. What we collect',
        body: 'We collect account data (email and password hash), project content you create in the app, billing and subscription metadata, and technical logs required for security and stability.',
      },
      {
        title: '2. How we use data',
        body: 'Data is used to provide generation features, keep your projects private in your account, process payments, prevent abuse, and provide support.',
      },
      {
        title: '3. Payments',
        body: 'Payments are processed by Stripe. We do not store full card details on our servers. Billing events are received through secure Stripe webhooks.',
      },
      {
        title: '4. Data sharing',
        body: 'We do not sell personal data. We only share data with service providers required to operate the product (for example payment or AI providers), under contractual and security controls.',
      },
      {
        title: '5. Retention and deletion',
        body: 'We retain data while your account is active or when required for legal obligations. You may request account deletion and we will remove data subject to compliance requirements.',
      },
      {
        title: '6. Contact',
        body: 'For privacy requests, contact support through the in-app Support block or your official support email.',
      },
    ],
  },
  uk: {
    back: 'Повернутись в застосунок',
    title: 'Політика конфіденційності',
    effectiveDate: 'Дата набуття чинності: 21 лютого 2026',
    sections: [
      {
        title: '1. Які дані ми збираємо',
        body: 'Ми збираємо дані акаунта (email і хеш пароля), контент проєктів, який ви створюєте в застосунку, метадані білінгу та підписки, а також технічні логи, необхідні для безпеки та стабільності.',
      },
      {
        title: '2. Як ми використовуємо дані',
        body: 'Дані використовуються для надання функцій генерації, збереження приватності ваших проєктів в акаунті, обробки платежів, запобігання зловживанням і підтримки користувачів.',
      },
      {
        title: '3. Платежі',
        body: 'Платежі обробляються через Stripe. Ми не зберігаємо повні дані банківських карток на наших серверах. Події білінгу надходять через захищені вебхуки Stripe.',
      },
      {
        title: '4. Передача даних',
        body: 'Ми не продаємо персональні дані. Ми передаємо дані лише сервіс-провайдерам, необхідним для роботи продукту (наприклад, платіжним або AI-провайдерам), у межах договірних і безпекових вимог.',
      },
      {
        title: '5. Зберігання та видалення',
        body: 'Ми зберігаємо дані, поки ваш акаунт активний або коли це вимагається законом. Ви можете запросити видалення акаунта, і ми видалимо дані з урахуванням юридичних зобов’язань.',
      },
      {
        title: '6. Контакти',
        body: 'З питань конфіденційності звертайтесь у підтримку через блок Support у застосунку або на офіційний email підтримки.',
      },
    ],
  },
  ru: {
    back: 'Вернуться в приложение',
    title: 'Политика конфиденциальности',
    effectiveDate: 'Дата вступления в силу: 21 февраля 2026',
    sections: [
      {
        title: '1. Какие данные мы собираем',
        body: 'Мы собираем данные аккаунта (email и хеш пароля), контент проектов, который вы создаете в приложении, метаданные биллинга и подписки, а также технические логи, необходимые для безопасности и стабильности.',
      },
      {
        title: '2. Как мы используем данные',
        body: 'Данные используются для предоставления функций генерации, сохранения приватности ваших проектов в аккаунте, обработки платежей, предотвращения злоупотреблений и поддержки пользователей.',
      },
      {
        title: '3. Платежи',
        body: 'Платежи обрабатываются через Stripe. Мы не храним полные данные банковских карт на наших серверах. События биллинга поступают через защищенные вебхуки Stripe.',
      },
      {
        title: '4. Передача данных',
        body: 'Мы не продаем персональные данные. Мы передаем данные только сервис-провайдерам, необходимым для работы продукта (например, платежным или AI-провайдерам), в рамках договорных и защитных требований.',
      },
      {
        title: '5. Хранение и удаление',
        body: 'Мы храним данные, пока ваш аккаунт активен или когда это требуется законом. Вы можете запросить удаление аккаунта, и мы удалим данные с учетом юридических обязательств.',
      },
      {
        title: '6. Контакты',
        body: 'По вопросам конфиденциальности обращайтесь в поддержку через блок Support в приложении или на официальный email поддержки.',
      },
    ],
  },
}

function resolvePolicyLanguage(raw: string | undefined): PolicyLang {
  if (raw === 'uk' || raw === 'ru' || raw === 'en') return raw
  return 'en'
}

export default async function PrivacyPolicyPage() {
  const cookieStore = await cookies()
  const lang = resolvePolicyLanguage(cookieStore.get('ui_language')?.value)
  const copy = privacyCopy[lang]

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
