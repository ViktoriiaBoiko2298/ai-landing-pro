import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'

export const metadata: Metadata = {
  title: 'Refund Policy | AI Landing Generator',
  description: 'Refund Policy for AI Landing Generator.',
}

type PolicyLang = 'en' | 'uk' | 'ru'

const refundCopy: Record<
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
    title: 'Refund Policy',
    effectiveDate: 'Effective date: February 21, 2026',
    sections: [
      {
        title: '1. Credit purchases',
        body: 'One-time credit purchases are generally non-refundable once credits are delivered to your account, except where required by law.',
      },
      {
        title: '2. Subscription charges',
        body: 'Subscription payments are billed in advance for each billing cycle. You may cancel anytime; cancellation stops future renewals and access remains until the end of the paid period.',
      },
      {
        title: '3. Exceptional refunds',
        body: 'We review refund requests for duplicate charges, technical billing errors, or confirmed service malfunction. Approved refunds are returned to the original payment method.',
      },
      {
        title: '4. How to request a refund',
        body: 'Contact support from the in-app Support block and include your account email, payment date, amount, and reason for request. We typically respond within 3 business days.',
      },
    ],
  },
  uk: {
    back: 'Повернутись в застосунок',
    title: 'Політика повернення',
    effectiveDate: 'Дата набуття чинності: 21 лютого 2026',
    sections: [
      {
        title: '1. Купівля кредитів',
        body: 'Разові покупки кредитів зазвичай не підлягають поверненню після зарахування на ваш акаунт, окрім випадків, передбачених законом.',
      },
      {
        title: '2. Оплата підписки',
        body: 'Підписка списується авансом за кожен платіжний період. Ви можете скасувати її у будь-який момент; скасування зупиняє наступні продовження, а доступ зберігається до кінця оплаченого періоду.',
      },
      {
        title: '3. Виняткові повернення',
        body: 'Ми розглядаємо запити на повернення у випадку дубльованих списань, технічних помилок у білінгу або підтвердженої несправності сервісу. Схвалені повернення надсилаються на початковий спосіб оплати.',
      },
      {
        title: '4. Як запросити повернення',
        body: 'Зверніться в підтримку через блок Support у застосунку та вкажіть email акаунта, дату платежу, суму та причину запиту. Зазвичай ми відповідаємо протягом 3 робочих днів.',
      },
    ],
  },
  ru: {
    back: 'Вернуться в приложение',
    title: 'Политика возврата',
    effectiveDate: 'Дата вступления в силу: 21 февраля 2026',
    sections: [
      {
        title: '1. Покупка кредитов',
        body: 'Разовые покупки кредитов обычно не подлежат возврату после зачисления на ваш аккаунт, кроме случаев, предусмотренных законом.',
      },
      {
        title: '2. Списания по подписке',
        body: 'Подписка оплачивается авансом за каждый расчетный период. Вы можете отменить ее в любой момент; отмена останавливает будущие продления, а доступ сохраняется до конца оплаченного периода.',
      },
      {
        title: '3. Исключительные возвраты',
        body: 'Мы рассматриваем запросы на возврат при дублирующих списаниях, технических ошибках биллинга или подтвержденной неисправности сервиса. Одобренные возвраты возвращаются на исходный способ оплаты.',
      },
      {
        title: '4. Как запросить возврат',
        body: 'Свяжитесь с поддержкой через блок Support в приложении и укажите email аккаунта, дату платежа, сумму и причину запроса. Обычно мы отвечаем в течение 3 рабочих дней.',
      },
    ],
  },
}

function resolvePolicyLanguage(raw: string | undefined): PolicyLang {
  if (raw === 'uk' || raw === 'ru' || raw === 'en') return raw
  return 'en'
}

export default async function RefundPolicyPage() {
  const cookieStore = await cookies()
  const lang = resolvePolicyLanguage(cookieStore.get('ui_language')?.value)
  const copy = refundCopy[lang]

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
