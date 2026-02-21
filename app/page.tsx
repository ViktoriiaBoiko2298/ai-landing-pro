'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from 'react'
import ReactMarkdown from 'react-markdown'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  CREDIT_PACKS,
  SUBSCRIPTION_PLANS,
  getAdsPackCost,
  getGenerationCost,
  type BillingPackId,
  type SubscriptionPlanId,
} from '@/lib/billing-config'

type Language = 'en' | 'uk' | 'ru'
type ViewTab = 'copy' | 'preview'
type PreviewSectionId = 'hero' | 'benefits' | 'proof' | 'cta' | 'links'

type BrandVoice = {
  audience: string
  toneRules: string
  bannedWords: string
  valueProps: string
}

type Project = {
  id: string
  title: string
  idea: string
  createdAt: string
  tags: string[]
  pinned: boolean
  model: string
  tone: string
  template: string
  seoMode: boolean
  keywordIntent: string
  competitorUrl?: string
  competitorNotes?: string
  brandVoice: BrandVoice
  adsPack?: AdsPack
  variants: Partial<Record<Language, string>>
}

type AdsPack = {
  google: string[]
  meta: string[]
  tiktok: string[]
}

type PreviewModel = {
  title: string
  subtitle: string
  features: string[]
  proof: string
  cta: string
  ctaUrl: string
  links: Array<{ label: string; href: string }>
}

type HeroVariant = {
  title: string
  subtitle: string
  cta: string
}

type JsonRecord = Record<string, unknown>
type AboutSection = {
  title: string
  text: string
  points?: string[]
}

type AboutContent = {
  intro: string
  sections: AboutSection[]
  shortVersion: string
}

type AccountUser = {
  id: string
  email: string
  createdAt: string
  subscriptionStatus: 'active' | 'canceled'
  subscriptionPlan?: string
  canceledAt?: string
}

const PROJECTS_STORAGE_KEY = 'landing-projects-v2'
const ACTIVE_PROJECT_STORAGE_KEY = 'landing-active-project-v2'
const UI_LANGUAGE_STORAGE_KEY = 'landing-ui-language-v1'
const BILLING_MODAL_DISMISSED_KEY = 'landing-billing-modal-dismissed-v1'

const toneOptions = ['friendly', 'premium', 'bold', 'professional', 'playful'] as const

const templateOptions = [
  'saas',
  'ecommerce',
  'agency',
  'app',
  'personal',
  'cafe',
  'course',
  'healthcare',
  'realestate',
  'beauty',
  'fitness',
  'fintech',
  'nonprofit',
  'event',
] as const
const modelOptions = [
  'gpt-4o-mini',
  'gpt-4.1-mini',
  'gpt-4.1',
  'gpt-4.5',
  'gpt-5',
  'gpt-5.1',
  'gpt-5.2',
] as const

const packLabelKeys: Record<BillingPackId, 'packStarter' | 'packGrowth' | 'packScale'> = {
  starter: 'packStarter',
  growth: 'packGrowth',
  scale: 'packScale',
}

const uiText: Record<Language, Record<string, string>> = {
  en: {
    appDescription:
      'Tone + template control, live preview, SEO mode, language variants, and export package.',
    navQuick: 'Quick Navigation',
    navOverview: 'Generator',
    navAbout: 'About',
    navProjects: 'Projects',
    navAccount: 'Cabinet',
    navSubscription: 'Subscription',
    navSupport: 'Support',
    interfaceLanguage: 'Interface Language',
    ideaPlaceholder: 'Describe your product, offer, and audience',
    briefSection: 'Brief',
    generationSetup: 'Generation setup',
    advancedSettings: 'Advanced settings',
    toneLabel: 'Tone',
    templateLabel: 'Template',
    modelLabel: 'Model',
    seoMode: 'SEO Mode',
    seoEnabled: 'Enabled',
    seoDisabled: 'Disabled',
    seoIntentPlaceholder: 'Primary keyword intent (e.g. best CRM for SMB teams)',
    brandVoice: 'Brand Voice Profile',
    audiencePlaceholder: 'Audience',
    toneRulesPlaceholder: 'Tone rules',
    bannedWordsPlaceholder: 'Banned words',
    valuePropsPlaceholder: 'Value propositions',
    resetForm: 'Reset',
    generate: 'Generate',
    generating: 'Generating...',
    useActiveSettings: 'Use Active Project Settings',
    copied: 'Copied',
    copy: 'Copy',
    outputLanguage: 'Output Language',
    view: 'View',
    copyTab: 'Copy',
    livePreview: 'Live Preview',
    hero: 'Hero',
    benefits: 'Benefits',
    socialProof: 'Social Proof',
    projects: 'Projects',
    projectsDescription: 'Search, pin, duplicate, and manage generated landing projects.',
    searchProjects: 'Search by title, idea, or tags',
    noProjects: 'No projects yet.',
    pinned: 'Pinned',
    pin: 'Pin',
    unpin: 'Unpin',
    duplicate: 'Duplicate',
    delete: 'Delete',
    copyAll: 'Copy All',
    notionReady: 'Notion-ready',
    webflowReady: 'Webflow-ready',
    docPasteHint: 'Copy All preserves formatting for Google Docs / MS Word.',
    quickLinks: 'Quick Links',
    editPreview: 'Edit Preview',
    applyPreviewEdits: 'Apply edits to text',
    resetPreviewEdits: 'Reset edits',
    aiShorter: 'Shorter',
    aiPunchier: 'Punchier',
    aiSpecific: 'More specific',
    heroVariants: 'A/B Hero Variants',
    generateVariants: 'Generate 3 variants',
    applyVariant: 'Apply',
    dragHint: 'Drag sections to reorder',
    templatePreset: 'Template preset',
    untitledProject: 'Untitled Project',
    projectCopySuffix: 'Copy',
    failedCopy: 'Failed to copy text',
    failedCopyAll: 'Failed to copy all content',
    failedPdf: 'Failed to download PDF',
    failedExport: 'Failed to export content',
    failedTranslate: 'Translation failed',
    failedGeneric: 'Something went wrong',
    creditsTitle: 'Credits',
    creditsDescription: 'Buy credits and spend them for each generation.',
    acquireCredits: 'Acquire credits',
    balanceLabel: 'Balance',
    creditsUnit: 'credits',
    creditsPerGeneration: 'Cost for selected model',
    buyNow: 'Buy',
    claimTrial: 'Claim trial',
    trialClaimedLabel: 'Trial claimed',
    trialTitle: 'Trial',
    trialSubtitle: '1 universal credit for any GPT model',
    skipForNow: 'Skip for now',
    checkoutRedirecting: 'Redirecting...',
    walletLoading: 'Loading balance...',
    billingSuccess: 'Payment successful. Credits were added to your wallet.',
    billingCanceled: 'Checkout canceled.',
    insufficientCredits: 'Not enough credits for the selected model.',
    loginRequiredGenerate: 'Sign in or register to generate requests.',
    loginRequiredCredits: 'Sign in to buy and use credits.',
    trialClaimedMessage: 'Trial credit activated.',
    trialAlreadyClaimedMessage: 'Trial credit was already activated before.',
    packStarter: 'Starter',
    packGrowth: 'Growth',
    packScale: 'Scale',
    aboutService: 'About service',
    aboutServiceOpenHint: 'Click to open a detailed product description.',
    aboutServiceWindowTitle: 'About AI Landing Generator',
    aboutServiceRowTitle: 'AI Landing Generator',
    shortVersionLabel: 'Short Version',
    closeWindow: 'Close',
    accountTitle: 'Personal Cabinet',
    accountDescription: 'Private projects, subscription, and support.',
    accountSignedInAs: 'Signed in as',
    accountNoAuth: 'Sign in to keep projects private and synced.',
    authLogin: 'Login',
    authRegister: 'Register',
    authEmailPlaceholder: 'Email',
    authPasswordPlaceholder: 'Password (min 6)',
    authSubmitLogin: 'Sign in',
    authSubmitRegister: 'Create account',
    authLogout: 'Logout',
    authLoading: 'Please wait...',
    privateProjectsNote: 'Your projects are private in your account.',
    subscriptionLabel: 'Subscription',
    subscriptionActive: 'Active',
    subscriptionCanceled: 'Canceled',
    cancelSubscription: 'Cancel subscription',
    cancelSubscriptionInProgress: 'Canceling...',
    supportTitle: 'Support',
    supportDescriptionCard: 'Send your question and we will reply in support.',
    supportPlaceholder: 'Describe your question or issue...',
    supportSend: 'Send to support',
    supportSent: 'Support request sent.',
    supportFailed: 'Failed to send support request.',
    competitiveMode: 'Competitive Mode',
    competitorUrlPlaceholder: 'Competitor URL (optional)',
    competitorNotesPlaceholder: 'Competitor strengths/weaknesses (optional)',
    adsPackTitle: 'Ads Pack',
    adsPackGenerate: 'Generate ads pack',
    adsPackGenerating: 'Generating ads...',
    adsPackGoogle: 'Google Ads',
    adsPackMeta: 'Meta Ads',
    adsPackTikTok: 'TikTok Ads',
    adsPackCost: 'Ads pack cost',
    failedAdsPack: 'Failed to generate ads pack',
    copyAdsPack: 'Copy ads pack',
    subscriptionPlansTitle: 'Subscription Plans',
    subscribeNow: 'Subscribe',
    managingBilling: 'Manage billing',
    noStripeCustomer: 'Complete at least one subscription checkout to open Billing Portal.',
    monthlyCreditsLabel: 'credits / month',
    stripeCheckoutUnavailable: 'Credit checkout is unavailable in this environment.',
    stripeSubscriptionsUnavailable: 'Subscriptions are unavailable in this environment.',
    stripeNotConfiguredHint: 'Stripe is not configured yet. Add Stripe keys in .env.local.',
    privacyPolicy: 'Privacy Policy',
    termsOfService: 'Terms of Service',
    refundPolicy: 'Refund Policy',
  },
  uk: {
    appDescription:
      'Керування тоном і шаблоном, live preview, SEO-режим, мовні варіанти та пакет експортів.',
    navQuick: 'Швидка навігація',
    navOverview: 'Генератор',
    navAbout: 'Опис',
    navProjects: 'Проєкти',
    navAccount: 'Кабінет',
    navSubscription: 'Підписка',
    navSupport: 'Підтримка',
    interfaceLanguage: 'Мова інтерфейсу',
    ideaPlaceholder: 'Опишіть продукт, офер і аудиторію',
    briefSection: 'Бриф',
    generationSetup: 'Налаштування генерації',
    advancedSettings: 'Розширені налаштування',
    toneLabel: 'Тон',
    templateLabel: 'Шаблон',
    modelLabel: 'Модель',
    seoMode: 'SEO режим',
    seoEnabled: 'Увімкнено',
    seoDisabled: 'Вимкнено',
    seoIntentPlaceholder: 'Намір ключового запиту (наприклад: найкраща CRM для SMB)',
    brandVoice: 'Профіль голосу бренду',
    audiencePlaceholder: 'Аудиторія',
    toneRulesPlaceholder: 'Правила тону',
    bannedWordsPlaceholder: 'Заборонені слова',
    valuePropsPlaceholder: 'Ціннісні пропозиції',
    resetForm: 'Скинути',
    generate: 'Згенерувати',
    generating: 'Генеруємо...',
    useActiveSettings: 'Використати налаштування активного проєкту',
    copied: 'Скопійовано',
    copy: 'Копіювати',
    outputLanguage: 'Мова результату',
    view: 'Перегляд',
    copyTab: 'Текст',
    livePreview: 'Live Preview',
    hero: 'Hero',
    benefits: 'Переваги',
    socialProof: 'Соціальний доказ',
    projects: 'Проєкти',
    projectsDescription: 'Пошук, закріплення, дублювання та керування згенерованими проєктами.',
    searchProjects: 'Пошук за назвою, ідеєю або тегами',
    noProjects: 'Поки немає проєктів.',
    pinned: 'Закріплено',
    pin: 'Закріпити',
    unpin: 'Відкріпити',
    duplicate: 'Дублювати',
    delete: 'Видалити',
    copyAll: 'Копіювати все',
    notionReady: 'Для Notion',
    webflowReady: 'Для Webflow',
    docPasteHint: 'Кнопка "Копіювати все" зберігає форматування для Google Docs / MS Word.',
    quickLinks: 'Швидкі посилання',
    editPreview: 'Редагувати превʼю',
    applyPreviewEdits: 'Застосувати правки до тексту',
    resetPreviewEdits: 'Скинути правки',
    aiShorter: 'Коротше',
    aiPunchier: 'Енергійніше',
    aiSpecific: 'Конкретніше',
    heroVariants: 'A/B варіанти Hero',
    generateVariants: 'Згенерувати 3 варіанти',
    applyVariant: 'Застосувати',
    dragHint: 'Перетягуйте секції для зміни порядку',
    templatePreset: 'Шаблон превʼю',
    untitledProject: 'Без назви',
    projectCopySuffix: 'Копія',
    failedCopy: 'Не вдалося скопіювати текст',
    failedCopyAll: 'Не вдалося скопіювати весь контент',
    failedPdf: 'Не вдалося завантажити PDF',
    failedExport: 'Не вдалося експортувати контент',
    failedTranslate: 'Помилка перекладу',
    failedGeneric: 'Щось пішло не так',
    creditsTitle: 'Кредити',
    creditsDescription: 'Купуйте кредити та витрачайте їх на кожну генерацію.',
    acquireCredits: 'Придбати кредити',
    balanceLabel: 'Баланс',
    creditsUnit: 'кредитів',
    creditsPerGeneration: 'Вартість для вибраної моделі',
    buyNow: 'Купити',
    claimTrial: 'Активувати trial',
    trialClaimedLabel: 'Trial активовано',
    trialTitle: 'Trial',
    trialSubtitle: '1 універсальний кредит для будь-якої GPT моделі',
    skipForNow: 'Пропустити',
    checkoutRedirecting: 'Переадресація...',
    walletLoading: 'Завантаження балансу...',
    billingSuccess: 'Оплата успішна. Кредити зараховано.',
    billingCanceled: 'Оплату скасовано.',
    insufficientCredits: 'Недостатньо кредитів для вибраної моделі.',
    loginRequiredGenerate: 'Увійдіть або зареєструйтесь, щоб генерувати запити.',
    loginRequiredCredits: 'Увійдіть, щоб купувати та використовувати кредити.',
    trialClaimedMessage: 'Trial-кредит активовано.',
    trialAlreadyClaimedMessage: 'Trial-кредит вже був активований раніше.',
    packStarter: 'Starter',
    packGrowth: 'Growth',
    packScale: 'Scale',
    aboutService: 'Про сервіс',
    aboutServiceOpenHint: 'Натисніть, щоб відкрити повний опис продукту.',
    aboutServiceWindowTitle: 'Про AI Landing Generator',
    aboutServiceRowTitle: 'AI Landing Generator',
    shortVersionLabel: 'Коротка версія',
    closeWindow: 'Закрити',
    accountTitle: 'Особистий кабінет',
    accountDescription: 'Приватні проєкти, підписка та підтримка.',
    accountSignedInAs: 'Ви увійшли як',
    accountNoAuth: 'Увійдіть, щоб зберігати приватні проєкти та синхронізацію.',
    authLogin: 'Вхід',
    authRegister: 'Реєстрація',
    authEmailPlaceholder: 'Email',
    authPasswordPlaceholder: 'Пароль (мін. 6)',
    authSubmitLogin: 'Увійти',
    authSubmitRegister: 'Створити акаунт',
    authLogout: 'Вийти',
    authLoading: 'Зачекайте...',
    privateProjectsNote: 'Ваші проєкти приватні у вашому кабінеті.',
    subscriptionLabel: 'Підписка',
    subscriptionActive: 'Активна',
    subscriptionCanceled: 'Скасована',
    cancelSubscription: 'Скасувати підписку',
    cancelSubscriptionInProgress: 'Скасовуємо...',
    supportTitle: 'Підтримка',
    supportDescriptionCard: 'Надішліть питання, і ми відповімо через підтримку.',
    supportPlaceholder: 'Опишіть ваше питання або проблему...',
    supportSend: 'Надіслати в підтримку',
    supportSent: 'Запит у підтримку надіслано.',
    supportFailed: 'Не вдалося надіслати запит у підтримку.',
    competitiveMode: 'Конкурентний режим',
    competitorUrlPlaceholder: 'URL конкурента (необовʼязково)',
    competitorNotesPlaceholder: 'Сильні/слабкі сторони конкурента (необовʼязково)',
    adsPackTitle: 'Пакет креативів',
    adsPackGenerate: 'Згенерувати пакет креативів',
    adsPackGenerating: 'Генеруємо креативи...',
    adsPackGoogle: 'Google Ads',
    adsPackMeta: 'Meta Ads',
    adsPackTikTok: 'TikTok Ads',
    adsPackCost: 'Вартість пакета креативів',
    failedAdsPack: 'Не вдалося згенерувати пакет креативів',
    copyAdsPack: 'Копіювати пакет креативів',
    subscriptionPlansTitle: 'Тарифні плани',
    subscribeNow: 'Підписатися',
    managingBilling: 'Керувати billing',
    noStripeCustomer: 'Завершіть хоча б одну підписку, щоб відкрити Billing Portal.',
    monthlyCreditsLabel: 'кредитів / місяць',
    stripeCheckoutUnavailable: 'Оплата кредитів недоступна в цьому середовищі.',
    stripeSubscriptionsUnavailable: 'Підписки недоступні в цьому середовищі.',
    stripeNotConfiguredHint: 'Stripe ще не налаштований. Додайте Stripe-ключі у .env.local.',
    privacyPolicy: 'Політика конфіденційності',
    termsOfService: 'Умови користування',
    refundPolicy: 'Політика повернення',
  },
  ru: {
    appDescription:
      'AI Landing Generator — AI-платформа для быстрого создания продающих текстов лендинга: от оффера и преимуществ до CTA и SEO-блоков.',
    navQuick: 'Быстрая навигация',
    navOverview: 'Генератор',
    navAbout: 'Описание',
    navProjects: 'Проекты',
    navAccount: 'Кабинет',
    navSubscription: 'Подписка',
    navSupport: 'Поддержка',
    interfaceLanguage: 'Язык интерфейса',
    ideaPlaceholder: 'Опишите продукт, оффер и аудиторию',
    briefSection: 'Бриф',
    generationSetup: 'Настройки генерации',
    advancedSettings: 'Расширенные настройки',
    toneLabel: 'Тон',
    templateLabel: 'Шаблон',
    modelLabel: 'Модель',
    seoMode: 'SEO режим',
    seoEnabled: 'Включено',
    seoDisabled: 'Выключено',
    seoIntentPlaceholder: 'Интент ключевого запроса (например: лучшая CRM для SMB)',
    brandVoice: 'Профиль голоса бренда',
    audiencePlaceholder: 'Аудитория',
    toneRulesPlaceholder: 'Правила тона',
    bannedWordsPlaceholder: 'Запрещенные слова',
    valuePropsPlaceholder: 'Ценностные предложения',
    resetForm: 'Сбросить',
    generate: 'Сгенерировать',
    generating: 'Генерация...',
    useActiveSettings: 'Применить настройки активного проекта',
    copied: 'Скопировано',
    copy: 'Копировать',
    outputLanguage: 'Язык результата',
    view: 'Режим',
    copyTab: 'Текст',
    livePreview: 'Live Preview',
    hero: 'Hero',
    benefits: 'Преимущества',
    socialProof: 'Социальное доказательство',
    projects: 'Проекты',
    projectsDescription: 'Поиск, закрепление, дублирование и управление сгенерированными проектами.',
    searchProjects: 'Поиск по названию, идее или тегам',
    noProjects: 'Пока нет проектов.',
    pinned: 'Закреплено',
    pin: 'Закрепить',
    unpin: 'Открепить',
    duplicate: 'Дублировать',
    delete: 'Удалить',
    copyAll: 'Копировать всё',
    notionReady: 'Для Notion',
    webflowReady: 'Для Webflow',
    docPasteHint: 'Кнопка "Копировать всё" сохраняет форматирование для Google Docs / MS Word.',
    quickLinks: 'Быстрые ссылки',
    editPreview: 'Редактировать превью',
    applyPreviewEdits: 'Применить правки к тексту',
    resetPreviewEdits: 'Сбросить правки',
    aiShorter: 'Короче',
    aiPunchier: 'Ярче',
    aiSpecific: 'Конкретнее',
    heroVariants: 'A/B варианты Hero',
    generateVariants: 'Сгенерировать 3 варианта',
    applyVariant: 'Применить',
    dragHint: 'Перетаскивайте секции, чтобы менять порядок',
    templatePreset: 'Шаблон превью',
    untitledProject: 'Без названия',
    projectCopySuffix: 'Копия',
    failedCopy: 'Не удалось скопировать текст',
    failedCopyAll: 'Не удалось скопировать весь контент',
    failedPdf: 'Не удалось скачать PDF',
    failedExport: 'Не удалось экспортировать контент',
    failedTranslate: 'Ошибка перевода',
    failedGeneric: 'Что-то пошло не так',
    creditsTitle: 'Кредиты',
    creditsDescription: 'Покупайте кредиты и тратьте их на каждую генерацию.',
    acquireCredits: 'Приобрести кредиты',
    balanceLabel: 'Баланс',
    creditsUnit: 'кредитов',
    creditsPerGeneration: 'Стоимость для выбранной модели',
    buyNow: 'Купить',
    claimTrial: 'Активировать trial',
    trialClaimedLabel: 'Trial активирован',
    trialTitle: 'Trial',
    trialSubtitle: '1 универсальный кредит для любой GPT модели',
    skipForNow: 'Пропустить',
    checkoutRedirecting: 'Переадресация...',
    walletLoading: 'Загрузка баланса...',
    billingSuccess: 'Оплата успешна. Кредиты начислены.',
    billingCanceled: 'Оплата отменена.',
    insufficientCredits: 'Недостаточно кредитов для выбранной модели.',
    loginRequiredGenerate: 'Войдите или зарегистрируйтесь, чтобы генерировать запросы.',
    loginRequiredCredits: 'Войдите, чтобы покупать и использовать кредиты.',
    trialClaimedMessage: 'Trial-кредит активирован.',
    trialAlreadyClaimedMessage: 'Trial-кредит уже был активирован ранее.',
    packStarter: 'Starter',
    packGrowth: 'Growth',
    packScale: 'Scale',
    aboutService: 'О сервисе',
    aboutServiceOpenHint: 'Нажмите, чтобы открыть полное описание продукта.',
    aboutServiceWindowTitle: 'О AI Landing Generator',
    aboutServiceRowTitle: 'AI Landing Generator',
    shortVersionLabel: 'Короткая версия',
    closeWindow: 'Закрыть',
    accountTitle: 'Личный кабинет',
    accountDescription: 'Приватные проекты, подписка и поддержка.',
    accountSignedInAs: 'Вы вошли как',
    accountNoAuth: 'Войдите, чтобы хранить приватные проекты и синхронизацию.',
    authLogin: 'Вход',
    authRegister: 'Регистрация',
    authEmailPlaceholder: 'Email',
    authPasswordPlaceholder: 'Пароль (мин. 6)',
    authSubmitLogin: 'Войти',
    authSubmitRegister: 'Создать аккаунт',
    authLogout: 'Выйти',
    authLoading: 'Подождите...',
    privateProjectsNote: 'Ваши проекты приватны в личном кабинете.',
    subscriptionLabel: 'Подписка',
    subscriptionActive: 'Активна',
    subscriptionCanceled: 'Отменена',
    cancelSubscription: 'Отменить подписку',
    cancelSubscriptionInProgress: 'Отменяем...',
    supportTitle: 'Поддержка',
    supportDescriptionCard: 'Отправьте вопрос, и мы ответим через поддержку.',
    supportPlaceholder: 'Опишите вопрос или проблему...',
    supportSend: 'Отправить в поддержку',
    supportSent: 'Запрос в поддержку отправлен.',
    supportFailed: 'Не удалось отправить запрос в поддержку.',
    competitiveMode: 'Конкурентный режим',
    competitorUrlPlaceholder: 'URL конкурента (необязательно)',
    competitorNotesPlaceholder: 'Сильные/слабые стороны конкурента (необязательно)',
    adsPackTitle: 'Пакет креативов',
    adsPackGenerate: 'Сгенерировать пакет креативов',
    adsPackGenerating: 'Генерируем креативы...',
    adsPackGoogle: 'Google Ads',
    adsPackMeta: 'Meta Ads',
    adsPackTikTok: 'TikTok Ads',
    adsPackCost: 'Стоимость пакета креативов',
    failedAdsPack: 'Не удалось сгенерировать пакет креативов',
    copyAdsPack: 'Копировать пакет креативов',
    subscriptionPlansTitle: 'Тарифные планы',
    subscribeNow: 'Подписаться',
    managingBilling: 'Управлять billing',
    noStripeCustomer: 'Завершите хотя бы одну подписку, чтобы открыть Billing Portal.',
    monthlyCreditsLabel: 'кредитов / месяц',
    stripeCheckoutUnavailable: 'Оплата кредитов недоступна в этом окружении.',
    stripeSubscriptionsUnavailable: 'Подписки недоступны в этом окружении.',
    stripeNotConfiguredHint: 'Stripe еще не настроен. Добавьте ключи Stripe в .env.local.',
    privacyPolicy: 'Политика конфиденциальности',
    termsOfService: 'Условия использования',
    refundPolicy: 'Политика возврата',
  },
}

const outputLanguageLabels: Record<Language, Record<Language, string>> = {
  en: { en: 'English', uk: 'Ukrainian', ru: 'Russian' },
  uk: { en: 'Англійська', uk: 'Українська', ru: 'Російська' },
  ru: { en: 'Английский', uk: 'Украинский', ru: 'Русский' },
}

const toneLabels: Record<Language, Record<(typeof toneOptions)[number], string>> = {
  en: {
    friendly: 'Friendly',
    premium: 'Premium',
    bold: 'Bold',
    professional: 'Professional',
    playful: 'Playful',
  },
  uk: {
    friendly: 'Дружній',
    premium: 'Преміум',
    bold: 'Сміливий',
    professional: 'Професійний',
    playful: 'Грайливий',
  },
  ru: {
    friendly: 'Дружелюбный',
    premium: 'Премиум',
    bold: 'Смелый',
    professional: 'Профессиональный',
    playful: 'Игривый',
  },
}

const templateLabels: Record<Language, Record<(typeof templateOptions)[number], string>> = {
  en: {
    saas: 'SaaS',
    ecommerce: 'E-commerce',
    agency: 'Agency',
    app: 'Mobile App',
    personal: 'Personal Brand',
    cafe: 'Cafe',
    course: 'Online Course',
    healthcare: 'Healthcare',
    realestate: 'Real Estate',
    beauty: 'Beauty Studio',
    fitness: 'Fitness',
    fintech: 'Fintech',
    nonprofit: 'Non-profit',
    event: 'Event',
  },
  uk: {
    saas: 'SaaS',
    ecommerce: 'E-commerce',
    agency: 'Агенція',
    app: 'Мобільний застосунок',
    personal: 'Персональний бренд',
    cafe: 'Кафе',
    course: 'Онлайн-курс',
    healthcare: 'Медицина',
    realestate: 'Нерухомість',
    beauty: 'Бʼюті-студія',
    fitness: 'Фітнес',
    fintech: 'Фінтех',
    nonprofit: 'Неприбуткова організація',
    event: 'Подія',
  },
  ru: {
    saas: 'SaaS',
    ecommerce: 'E-commerce',
    agency: 'Агентство',
    app: 'Мобильное приложение',
    personal: 'Личный бренд',
    cafe: 'Кафе',
    course: 'Онлайн-курс',
    healthcare: 'Медицина',
    realestate: 'Недвижимость',
    beauty: 'Бьюти-студия',
    fitness: 'Фитнес',
    fintech: 'Финтех',
    nonprofit: 'НКО',
    event: 'Событие',
  },
}

const defaultBrandVoice: BrandVoice = {
  audience: '',
  toneRules: '',
  bannedWords: '',
  valueProps: '',
}

const aboutServiceContent: Record<Language, AboutContent> = {
  en: {
    intro:
      'AI Landing Generator is a web service for founders, marketers, experts, agencies, and product teams that need high-converting landing copy in minutes.',
    sections: [
      {
        title: 'For whom',
        text: 'Built for teams that launch products and campaigns frequently.',
        points: [
          'Small and medium businesses running ad landing pages.',
          'Freelancers and agencies producing client pages.',
          'Experts and course creators launching offers.',
          'SaaS and eCommerce teams validating hypotheses fast.',
        ],
      },
      {
        title: 'What it includes',
        text: 'End-to-end copy workflow in one interface.',
        points: [
          'AI generation by idea, offer, and audience.',
          'GPT model selection and tone/template controls.',
          'SEO mode, multilingual output, and live preview editing.',
          'Export to PDF, DOCX, TXT, Notion, and Webflow.',
          'Credit billing with trial and paid packs.',
        ],
      },
      {
        title: 'What problem it solves',
        text: 'Most launches are delayed by copy production. This service reduces time from idea to publish-ready draft so teams launch faster.',
      },
      {
        title: 'Core value',
        text: 'Speed, control, flexibility, and scalability for repeated launches.',
        points: [
          'From idea to draft in minutes.',
          'Brand-aligned tone and structure.',
          'Easy edits, variants, languages, and export formats.',
          'Less routine copywork for the team.',
        ],
      },
    ],
    shortVersion:
      'AI Landing Generator is an AI platform for creating conversion-focused landing copy quickly, from headline and offer to CTA and SEO blocks.',
  },
  uk: {
    intro:
      'AI Landing Generator — це веб-сервіс для підприємців, маркетологів, експертів, агенцій і продукт-команд, яким потрібен конверсійний лендинг-текст за хвилини.',
    sections: [
      {
        title: 'Для кого',
        text: 'Підійде тим, хто регулярно запускає продукти та рекламу.',
        points: [
          'Малий і середній бізнес для рекламних лендингів.',
          'Фрилансери та агенції для клієнтських запусків.',
          'Експерти та автори курсів для нових оферів.',
          'SaaS та eCommerce-команди для швидких гіпотез.',
        ],
      },
      {
        title: 'Що входить у продукт',
        text: 'Повний цикл створення тексту в одному інтерфейсі.',
        points: [
          'AI-генерація під ідею, офер і аудиторію.',
          'Вибір GPT-моделі, контроль тону і шаблону.',
          'SEO-режим, мультимовність, live preview з редагуванням.',
          'Експорт у PDF, DOCX, TXT, Notion і Webflow.',
          'Кредитна модель: trial + платні пакети.',
        ],
      },
      {
        title: 'Яку проблему вирішує',
        text: 'Запуски часто затримуються через копірайт. Сервіс скорочує шлях від ідеї до драфту, який можна одразу публікувати.',
      },
      {
        title: 'Головна цінність',
        text: 'Швидкість, контроль, гнучкість і масштабованість.',
        points: [
          'Від ідеї до драфту за хвилини.',
          'Текст у тоні вашого бренду.',
          'Легке редагування, варіанти, мови та формати.',
          'Менше рутини для команди.',
        ],
      },
    ],
    shortVersion:
      'AI Landing Generator — AI-платформа для швидкого створення продаючих текстів лендингу: від оферу й переваг до CTA та SEO-блоків.',
  },
  ru: {
    intro:
      'AI Landing Generator — это веб-сервис для предпринимателей, маркетологов, экспертов, агентств и продакт-команд, которым нужен продающий текст лендинга за минуты.',
    sections: [
      {
        title: 'Для кого',
        text: 'Подходит командам, которые регулярно запускают продукты и рекламу.',
        points: [
          'Малый и средний бизнес для рекламных лендингов.',
          'Фрилансеры и агентства для клиентских запусков.',
          'Эксперты и авторы курсов для новых офферов.',
          'SaaS и eCommerce-команды для быстрых тестов гипотез.',
        ],
      },
      {
        title: 'Что входит в продукт',
        text: 'Полный цикл создания текста в одном интерфейсе.',
        points: [
          'AI-генерация под идею, оффер и аудиторию.',
          'Выбор GPT-модели, контроль тона и шаблонов.',
          'SEO-режим, мультиязычность, live preview с редактированием.',
          'Экспорт в PDF, DOCX, TXT, Notion и Webflow.',
          'Кредитная система: trial + платные пакеты.',
        ],
      },
      {
        title: 'Какую проблему решает',
        text: 'Большинство запусков тормозятся на копирайте. Сервис сокращает путь от идеи до готового драфта, который можно сразу публиковать.',
      },
      {
        title: 'Главная ценность',
        text: 'Скорость, контроль, гибкость и масштабируемость.',
        points: [
          'От идеи до черновика за минуты.',
          'Текст в нужном тоне бренда.',
          'Быстрое редактирование, варианты, языки и форматы.',
          'Меньше рутины для команды.',
        ],
      },
    ],
    shortVersion:
      'AI Landing Generator — AI-платформа для быстрого создания продающих текстов лендинга: от оффера и преимуществ до CTA и SEO-блоков.',
  },
}

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleString()
  } catch {
    return value
  }
}

function formatUsdCents(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value / 100)
}

function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function stripInlineMarkdown(value: string) {
  return value
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim()
}

function markdownToDocText(markdown: string) {
  return markdown
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```/g, '').trim())
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
}

function parseInlineMarkdownToHtml(text: string) {
  const escaped = escapeHtml(text)
  const withLinks = escaped.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
    '<a href="$2">$1</a>'
  )
  const withBold = withLinks.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  const withItalic = withBold.replace(/\*([^*]+)\*/g, '<em>$1</em>')
  const withCode = withItalic.replace(/`([^`]+)`/g, '<code>$1</code>')
  return withCode
}

function markdownToHtml(markdown: string) {
  const lines = markdown.replace(/\r/g, '').split('\n')
  const chunks: string[] = []
  let inList = false
  let inCode = false
  let codeLanguage = ''
  let codeLines: string[] = []

  const closeList = () => {
    if (inList) {
      chunks.push('</ul>')
      inList = false
    }
  }

  const closeCode = () => {
    if (!inCode) return
    const langClass = codeLanguage ? ` class="language-${codeLanguage}"` : ''
    chunks.push(
      `<pre><code${langClass}>${escapeHtml(codeLines.join('\n'))}</code></pre>`
    )
    inCode = false
    codeLanguage = ''
    codeLines = []
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (line.startsWith('```')) {
      closeList()
      if (inCode) {
        closeCode()
      } else {
        inCode = true
        codeLanguage = line.slice(3).trim()
      }
      continue
    }

    if (inCode) {
      codeLines.push(rawLine)
      continue
    }

    if (!line) {
      closeList()
      continue
    }

    if (line.startsWith('### ')) {
      closeList()
      chunks.push(`<h3>${parseInlineMarkdownToHtml(line.slice(4))}</h3>`)
      continue
    }
    if (line.startsWith('## ')) {
      closeList()
      chunks.push(`<h2>${parseInlineMarkdownToHtml(line.slice(3))}</h2>`)
      continue
    }
    if (line.startsWith('# ')) {
      closeList()
      chunks.push(`<h1>${parseInlineMarkdownToHtml(line.slice(2))}</h1>`)
      continue
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!inList) {
        chunks.push('<ul>')
        inList = true
      }
      chunks.push(`<li>${parseInlineMarkdownToHtml(line.slice(2))}</li>`)
      continue
    }

    closeList()
    chunks.push(`<p>${parseInlineMarkdownToHtml(line)}</p>`)
  }

  closeCode()
  closeList()
  return chunks.join('\n')
}

function buildPreviewFromMarkdown(markdown: string, fallbackTitle: string): PreviewModel {
  const lines = markdown.replace(/\r/g, '').split('\n').map((line) => line.trim())
  const meaningful = lines.filter(Boolean)

  const heading = meaningful.find((line) => line.startsWith('# '))
  const title = stripInlineMarkdown(heading?.slice(2).trim() || fallbackTitle || 'Landing Headline')

  const subtitle = stripInlineMarkdown(
    meaningful.find(
      (line) => !line.startsWith('#') && !line.startsWith('- ') && !line.startsWith('* ')
    ) || 'Clear value proposition goes here.'
  )

  const features = meaningful
    .filter((line) => line.startsWith('- ') || line.startsWith('* '))
    .map((line) => stripInlineMarkdown(line.slice(2).trim()))
    .slice(0, 6)

  const fallbackFeatures =
    features.length > 0
      ? features
      : subtitle
          .split('.')
          .map((part) => part.trim())
          .filter(Boolean)
          .slice(0, 3)

  const proof =
    stripInlineMarkdown(
      meaningful.find((line) => /customers|trusted|users|results|proof|testimonial/i.test(line)) ||
    'Trusted by teams that need conversion-focused copy fast.'
    )

  const cta =
    stripInlineMarkdown(
      meaningful.find((line) => /call to action|start|book|try|sign up|get started/i.test(line)) ||
    'Start your free trial'
    )

  const links = Array.from(
    markdown.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)
  )
    .slice(0, 4)
    .map((match) => ({
      label: stripInlineMarkdown(match[1]),
      href: match[2],
    }))

  const ctaUrl = links[0]?.href || '#lead'

  return {
    title,
    subtitle,
    features: fallbackFeatures,
    proof,
    cta,
    ctaUrl,
    links,
  }
}

function getTemplateSectionOrder(template: string): PreviewSectionId[] {
  switch (template) {
    case 'ecommerce':
      return ['hero', 'cta', 'benefits', 'proof', 'links']
    case 'agency':
      return ['hero', 'proof', 'benefits', 'cta', 'links']
    case 'app':
      return ['hero', 'benefits', 'cta', 'proof', 'links']
    case 'personal':
      return ['hero', 'proof', 'cta', 'benefits', 'links']
    case 'cafe':
      return ['hero', 'benefits', 'cta', 'proof', 'links']
    default:
      return ['hero', 'benefits', 'proof', 'cta', 'links']
  }
}

function normalizeSectionOrder(order: PreviewSectionId[]) {
  const all: PreviewSectionId[] = ['hero', 'benefits', 'proof', 'cta', 'links']
  const unique = order.filter((item, index) => all.includes(item) && order.indexOf(item) === index)
  const missing = all.filter((item) => !unique.includes(item))
  return [...unique, ...missing]
}

function getTemplatePreviewClasses(template: string) {
  switch (template) {
    case 'ecommerce':
      return {
        hero: 'border-fuchsia-300/25 bg-fuchsia-300/5',
        section: 'border-fuchsia-300/20 bg-fuchsia-300/[0.04]',
      }
    case 'agency':
      return {
        hero: 'border-amber-300/25 bg-amber-300/5',
        section: 'border-amber-300/20 bg-amber-300/[0.04]',
      }
    case 'app':
      return {
        hero: 'border-sky-300/25 bg-sky-300/5',
        section: 'border-sky-300/20 bg-sky-300/[0.04]',
      }
    case 'personal':
      return {
        hero: 'border-violet-300/25 bg-violet-300/5',
        section: 'border-violet-300/20 bg-violet-300/[0.04]',
      }
    case 'cafe':
      return {
        hero: 'border-orange-300/25 bg-orange-300/5',
        section: 'border-orange-300/20 bg-orange-300/[0.04]',
      }
    default:
      return {
        hero: 'border-cyan-300/20 bg-cyan-300/5',
        section: 'border-white/10 bg-white/[0.02]',
      }
  }
}

function previewToMarkdown(preview: PreviewModel) {
  const lines: string[] = []
  lines.push(`# ${preview.title}`)
  lines.push('')
  lines.push(preview.subtitle)
  lines.push('')
  lines.push('## Key Benefits')
  lines.push('')
  for (const feature of preview.features) {
    lines.push(`- ${feature}`)
  }
  lines.push('')
  lines.push('## Social Proof')
  lines.push('')
  lines.push(preview.proof)
  lines.push('')
  lines.push('## Call to Action')
  lines.push('')
  lines.push(`[${preview.cta}](${preview.ctaUrl || '#'})`)
  if (preview.links.length > 0) {
    lines.push('')
    lines.push('## Quick Links')
    lines.push('')
    for (const link of preview.links) {
      lines.push(`- [${link.label}](${link.href})`)
    }
  }
  return lines.join('\n')
}

function parseBenefitsFromRefinedText(value: string) {
  const cleaned = value
    .split('\n')
    .map((line) => line.trim())
    .map((line) => line.replace(/^[-*]\s+/, '').trim())
    .filter(Boolean)
  return cleaned.length > 0 ? cleaned.slice(0, 8) : [value.trim()]
}

function cleanTags(rawTags: unknown, fallback: string[]) {
  if (!Array.isArray(rawTags)) return fallback
  return rawTags
    .map((item) => (typeof item === 'string' ? item.trim().toLowerCase() : ''))
    .filter(Boolean)
    .slice(0, 8)
}

function normalizeAdsList(raw: unknown) {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, 8)
}

function parseProjectAdsPack(raw: unknown): AdsPack | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const typed = raw as Partial<AdsPack>
  const google = normalizeAdsList(typed.google)
  const meta = normalizeAdsList(typed.meta)
  const tiktok = normalizeAdsList(typed.tiktok)
  if (google.length === 0 && meta.length === 0 && tiktok.length === 0) return undefined
  return { google, meta, tiktok }
}

function parseProjects(raw: string | null): Project[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []

    return parsed.reduce<Project[]>((acc, item) => {
        const typed = item as Partial<Project>
        if (!typed || typeof typed !== 'object') return acc
        if (typeof typed.id !== 'string') return acc
        if (typeof typed.title !== 'string') return acc
        if (typeof typed.idea !== 'string') return acc
        if (typeof typed.createdAt !== 'string') return acc

        const variants = typed.variants && typeof typed.variants === 'object' ? typed.variants : {}
        const normalizedVariants: Partial<Record<Language, string>> = {}
        if (typeof (variants as Partial<Record<Language, string>>).en === 'string') {
          normalizedVariants.en = (variants as Partial<Record<Language, string>>).en
        }
        if (typeof (variants as Partial<Record<Language, string>>).uk === 'string') {
          normalizedVariants.uk = (variants as Partial<Record<Language, string>>).uk
        }
        if (typeof (variants as Partial<Record<Language, string>>).ru === 'string') {
          normalizedVariants.ru = (variants as Partial<Record<Language, string>>).ru
        }

        const project: Project = {
          id: typed.id,
          title: typed.title,
          idea: typed.idea,
          createdAt: typed.createdAt,
          tags: Array.isArray(typed.tags)
            ? typed.tags.filter((tag): tag is string => typeof tag === 'string')
            : [],
          pinned: Boolean(typed.pinned),
          model: typeof typed.model === 'string' && typed.model.trim() ? typed.model : 'gpt-4o-mini',
          tone: typeof typed.tone === 'string' ? typed.tone : 'friendly',
          template: typeof typed.template === 'string' ? typed.template : 'saas',
          seoMode: Boolean(typed.seoMode),
          keywordIntent: typeof typed.keywordIntent === 'string' ? typed.keywordIntent : '',
          competitorUrl:
            typeof typed.competitorUrl === 'string' ? typed.competitorUrl : '',
          competitorNotes:
            typeof typed.competitorNotes === 'string' ? typed.competitorNotes : '',
          brandVoice:
            typed.brandVoice && typeof typed.brandVoice === 'object'
              ? {
                  audience:
                    typeof typed.brandVoice.audience === 'string'
                      ? typed.brandVoice.audience
                      : '',
                  toneRules:
                    typeof typed.brandVoice.toneRules === 'string'
                      ? typed.brandVoice.toneRules
                      : '',
                  bannedWords:
                    typeof typed.brandVoice.bannedWords === 'string'
                      ? typed.brandVoice.bannedWords
                      : '',
                  valueProps:
                    typeof typed.brandVoice.valueProps === 'string'
                      ? typed.brandVoice.valueProps
                      : '',
                }
              : { ...defaultBrandVoice },
          adsPack: parseProjectAdsPack(typed.adsPack),
          variants: normalizedVariants,
        }
        acc.push(project)
        return acc
      }, [])
  } catch {
    return []
  }
}

function parseAccountUser(raw: unknown): AccountUser | null {
  if (!raw || typeof raw !== 'object') return null
  const typed = raw as Partial<AccountUser>
  if (typeof typed.id !== 'string') return null
  if (typeof typed.email !== 'string') return null
  if (typeof typed.createdAt !== 'string') return null
  const subscriptionStatus =
    typed.subscriptionStatus === 'active' ? 'active' : 'canceled'
  return {
    id: typed.id,
    email: typed.email,
    createdAt: typed.createdAt,
    subscriptionStatus,
    subscriptionPlan:
      typeof typed.subscriptionPlan === 'string' ? typed.subscriptionPlan : 'free',
    canceledAt: typeof typed.canceledAt === 'string' ? typed.canceledAt : undefined,
  }
}

export default function Home() {
  const [idea, setIdea] = useState('')
  const [model, setModel] = useState('gpt-4o-mini')
  const [tone, setTone] = useState('friendly')
  const [template, setTemplate] = useState('saas')
  const [seoMode, setSeoMode] = useState(false)
  const [keywordIntent, setKeywordIntent] = useState('')
  const [competitorUrl, setCompetitorUrl] = useState('')
  const [competitorNotes, setCompetitorNotes] = useState('')
  const [brandVoice, setBrandVoice] = useState<BrandVoice>({ ...defaultBrandVoice })

  const [projects, setProjects] = useState<Project[]>([])
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [uiLanguage, setUiLanguage] = useState<Language>('en')
  const [language, setLanguage] = useState<Language>('en')
  const [viewTab, setViewTab] = useState<ViewTab>('copy')

  const [loading, setLoading] = useState(false)
  const [languageLoading, setLanguageLoading] = useState(false)
  const [error, setError] = useState('')
  const [accountUser, setAccountUser] = useState<AccountUser | null>(null)
  const [accountLoading, setAccountLoading] = useState(true)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authSubmitting, setAuthSubmitting] = useState(false)
  const [accountProjectsLoaded, setAccountProjectsLoaded] = useState(false)
  const [supportMessage, setSupportMessage] = useState('')
  const [supportSubmitting, setSupportSubmitting] = useState(false)
  const [supportStatus, setSupportStatus] = useState('')
  const [subscriptionCheckoutLoading, setSubscriptionCheckoutLoading] = useState<SubscriptionPlanId | null>(null)
  const [billingPortalLoading, setBillingPortalLoading] = useState(false)
  const [billingMessage, setBillingMessage] = useState('')
  const [walletLoading, setWalletLoading] = useState(true)
  const [walletBalance, setWalletBalance] = useState<number | null>(null)
  const [stripeCheckoutConfigured, setStripeCheckoutConfigured] = useState(false)
  const [stripeSubscriptionsConfigured, setStripeSubscriptionsConfigured] = useState(false)
  const [trialClaimed, setTrialClaimed] = useState(false)
  const [trialAvailable, setTrialAvailable] = useState(false)
  const [trialLoading, setTrialLoading] = useState(false)
  const [checkoutLoadingPack, setCheckoutLoadingPack] = useState<BillingPackId | null>(null)
  const [billingModalOpen, setBillingModalOpen] = useState(false)
  const [billingModalReady, setBillingModalReady] = useState(false)
  const [subscriptionPlansOpen, setSubscriptionPlansOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [previewEditMode, setPreviewEditMode] = useState(false)
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [editablePreview, setEditablePreview] = useState<PreviewModel | null>(null)
  const [sectionOrder, setSectionOrder] = useState<PreviewSectionId[]>([
    'hero',
    'benefits',
    'proof',
    'cta',
    'links',
  ])
  const [draggingSection, setDraggingSection] = useState<PreviewSectionId | null>(null)
  const [sectionAiLoading, setSectionAiLoading] = useState<Partial<Record<PreviewSectionId, boolean>>>({})
  const [heroVariants, setHeroVariants] = useState<HeroVariant[]>([])
  const [heroVariantsLoading, setHeroVariantsLoading] = useState(false)
  const [adsPackLoading, setAdsPackLoading] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  const t = uiText[uiLanguage]
  const aboutContent = aboutServiceContent[uiLanguage]
  const currentModelCost = getGenerationCost(model)
  const currentAdsPackCost = getAdsPackCost(model)
  const hasEnoughCredits =
    walletBalance !== null &&
    (walletBalance >= currentModelCost || (trialAvailable && walletBalance >= 1))
  const hasPaidSubscription =
    Boolean(accountUser) &&
    accountUser?.subscriptionStatus === 'active' &&
    Boolean(accountUser?.subscriptionPlan) &&
    accountUser?.subscriptionPlan !== 'free'
  const hasAdvancedData =
    seoMode ||
    Boolean(competitorUrl.trim()) ||
    Boolean(competitorNotes.trim()) ||
    Object.values(brandVoice).some(
      (value) => typeof value === 'string' && value.trim().length > 0
    )
  const pathname = usePathname() ?? '/'
  const isHomePage = pathname === '/'
  const isAboutPage = pathname === '/about'
  const isProjectsPage = pathname === '/projects'
  const isCabinetPage = pathname === '/cabinet'
  const isSubscriptionPage = pathname === '/subscription'
  const isSupportPage = pathname === '/support'
  const showGeneratorSection = isHomePage
  const showAboutSection = isAboutPage
  const showAccountCard = isCabinetPage || isSubscriptionPage
  const showProjectsCard = isProjectsPage
  const showSupportCard = isSupportPage

  const refreshWallet = useCallback(async () => {
    setWalletLoading(true)
    try {
      const res = await fetch('/api/billing/wallet', {
        method: 'GET',
        cache: 'no-store',
      })
      const data = (await res.json().catch(() => ({}))) as JsonRecord
      if (!res.ok) {
        if (res.status === 401) {
          setWalletBalance(0)
          setTrialClaimed(false)
          setTrialAvailable(false)
          setStripeCheckoutConfigured(false)
          setStripeSubscriptionsConfigured(false)
          return
        }
        const errorMessage = typeof data.error === 'string' ? data.error : t.failedGeneric
        throw new Error(errorMessage)
      }
      const balance = typeof data.balance === 'number' ? data.balance : 0
      const trialClaimedFromApi = Boolean(data.trialClaimed)
      const trialAvailableFromApi = Boolean(data.trialAvailable)
      const checkoutConfigured = Boolean(data.stripeCheckoutConfigured)
      const subscriptionsConfigured = Boolean(data.stripeSubscriptionsConfigured)
      setWalletBalance(balance)
      setTrialClaimed(trialClaimedFromApi)
      setTrialAvailable(trialAvailableFromApi)
      setStripeCheckoutConfigured(checkoutConfigured)
      setStripeSubscriptionsConfigured(subscriptionsConfigured)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedGeneric)
      setWalletBalance(0)
      setStripeCheckoutConfigured(false)
      setStripeSubscriptionsConfigured(false)
    } finally {
      setWalletLoading(false)
    }
  }, [t.failedGeneric])

  const refreshAccountSession = useCallback(async () => {
    setAccountLoading(true)
    try {
      const res = await fetch('/api/account/me', {
        method: 'GET',
        cache: 'no-store',
      })
      const data = (await res.json().catch(() => ({}))) as JsonRecord
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load account')
      const user = parseAccountUser(data.user)
      setAccountUser(user)
    } catch {
      setAccountUser(null)
    } finally {
      setAccountLoading(false)
    }
  }, [])

  const loadAccountProjects = useCallback(async () => {
    if (!accountUser) return
    setAccountProjectsLoaded(false)
    try {
      const res = await fetch('/api/account/projects', {
        method: 'GET',
        cache: 'no-store',
      })
      const data = (await res.json().catch(() => ({}))) as JsonRecord
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load projects')

      const projectsRaw = Array.isArray(data.projects) ? data.projects : []
      const normalized = parseProjects(JSON.stringify(projectsRaw))
      setProjects(normalized)
      setActiveProjectId((prev) =>
        prev && normalized.some((project) => project.id === prev)
          ? prev
          : normalized[0]?.id ?? null
      )
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedGeneric)
    } finally {
      setAccountProjectsLoaded(true)
    }
  }, [accountUser, t.failedGeneric])

  const submitAuthForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!authEmail.trim() || !authPassword.trim()) return

    setAuthSubmitting(true)
    setError('')
    setSupportStatus('')
    try {
      const endpoint = authMode === 'login' ? '/api/account/login' : '/api/account/register'
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: authEmail.trim(),
          password: authPassword,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as JsonRecord
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : t.failedGeneric)

      const user = parseAccountUser(data.user)
      if (!user) throw new Error(t.failedGeneric)

      setAccountUser(user)
      setAuthEmail('')
      setAuthPassword('')
      setAccountProjectsLoaded(false)
      void refreshWallet()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedGeneric)
    } finally {
      setAuthSubmitting(false)
    }
  }

  const logoutAccount = async () => {
    setError('')
    setSupportStatus('')
    try {
      await fetch('/api/account/logout', { method: 'POST' })
    } catch {}

    setAccountUser(null)
    setAccountProjectsLoaded(false)
    setSupportMessage('')
    const restoredProjects = parseProjects(localStorage.getItem(PROJECTS_STORAGE_KEY))
    setProjects(restoredProjects)
    setActiveProjectId(restoredProjects[0]?.id ?? null)
    setWalletBalance(0)
    setTrialClaimed(false)
    setTrialAvailable(false)
    setStripeCheckoutConfigured(false)
    setStripeSubscriptionsConfigured(false)
    setWalletLoading(false)
    setBillingModalOpen(false)
  }

  const sendSupportRequest = async () => {
    if (!accountUser) return
    if (!supportMessage.trim()) return

    setSupportSubmitting(true)
    setError('')
    setSupportStatus('')
    try {
      const res = await fetch('/api/account/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: supportMessage.trim() }),
      })
      const data = (await res.json().catch(() => ({}))) as JsonRecord
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : t.supportFailed)

      setSupportMessage('')
      setSupportStatus(t.supportSent)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.supportFailed)
    } finally {
      setSupportSubmitting(false)
    }
  }

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    void refreshAccountSession()
  }, [refreshAccountSession])

  useEffect(() => {
    setBillingModalReady(true)
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const billingStatus = params.get('billing')
    if (!billingStatus) return

    if (billingStatus === 'success') {
      setBillingMessage(t.billingSuccess)
      void refreshWallet()
      void refreshAccountSession()
    } else if (billingStatus === 'cancel') {
      setBillingMessage(t.billingCanceled)
    }

    params.delete('billing')
    const query = params.toString()
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
    window.history.replaceState({}, '', nextUrl)
  }, [refreshAccountSession, refreshWallet, t.billingCanceled, t.billingSuccess])

  useEffect(() => {
    const restoredProjects = parseProjects(localStorage.getItem(PROJECTS_STORAGE_KEY))
    setProjects(restoredProjects)
    const restoredUiLanguage = localStorage.getItem(UI_LANGUAGE_STORAGE_KEY)
    if (restoredUiLanguage === 'en' || restoredUiLanguage === 'uk' || restoredUiLanguage === 'ru') {
      setUiLanguage(restoredUiLanguage)
    }

    const restoredActive = localStorage.getItem(ACTIVE_PROJECT_STORAGE_KEY)
    if (restoredActive) {
      setActiveProjectId(restoredActive)
      return
    }

    if (restoredProjects[0]) {
      setActiveProjectId(restoredProjects[0].id)
    }
  }, [])

  useEffect(() => {
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects))
  }, [projects])

  useEffect(() => {
    if (!accountUser) {
      setAccountProjectsLoaded(false)
      setWalletBalance(0)
      setTrialClaimed(false)
      setTrialAvailable(false)
      setStripeCheckoutConfigured(false)
      setStripeSubscriptionsConfigured(false)
      setWalletLoading(false)
      setBillingModalOpen(false)
      return
    }
    const dismissed = localStorage.getItem(BILLING_MODAL_DISMISSED_KEY) === '1'
    setBillingModalOpen(!dismissed)
    void loadAccountProjects()
    void refreshWallet()
  }, [accountUser, loadAccountProjects, refreshWallet])

  useEffect(() => {
    if (!accountUser || !accountProjectsLoaded) return

    const timer = setTimeout(() => {
      void fetch('/api/account/projects', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projects }),
      }).then(async (res) => {
        if (res.ok) return
        const data = (await res.json().catch(() => ({}))) as JsonRecord
        if (typeof data.error === 'string') {
          setError(data.error)
        }
      })
    }, 600)

    return () => clearTimeout(timer)
  }, [accountUser, accountProjectsLoaded, projects])

  useEffect(() => {
    if (!activeProjectId) return
    localStorage.setItem(ACTIVE_PROJECT_STORAGE_KEY, activeProjectId)
  }, [activeProjectId])

  useEffect(() => {
    localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, uiLanguage)
    document.cookie = `ui_language=${uiLanguage}; path=/; max-age=31536000; samesite=lax`
  }, [uiLanguage])

  useEffect(() => {
    if (hasAdvancedData) {
      setAdvancedOpen(true)
    }
  }, [hasAdvancedData])

  const activeProject = useMemo(
    () => projects.find((project) => project.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  )

  useEffect(() => {
    if (!activeProject) return
    const hasRequestedLanguage = Boolean(activeProject.variants[language])
    if (!hasRequestedLanguage && activeProject.variants.en) {
      setLanguage('en')
    }
  }, [activeProject, language])

  const result = activeProject?.variants[language] ?? ''
  const baseResult = activeProject?.variants.en ?? ''

  useEffect(() => {
    if (result) {
      resultRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [result])

  const filteredProjects = useMemo(() => {
    const term = searchQuery.trim().toLowerCase()
    const base = !term
      ? [...projects]
      : projects.filter((project) => {
          const inTitle = project.title.toLowerCase().includes(term)
          const inIdea = project.idea.toLowerCase().includes(term)
          const inTags = project.tags.some((tag) => tag.toLowerCase().includes(term))
          return inTitle || inIdea || inTags
        })

    return base.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
  }, [projects, searchQuery])

  const preview = useMemo(
    () => buildPreviewFromMarkdown(result, activeProject?.title ?? 'Landing Preview'),
    [result, activeProject?.title]
  )

  useEffect(() => {
    if (!activeProjectId || !activeProject || !result.trim()) {
      setEditablePreview(null)
      setHeroVariants([])
      return
    }
    setEditablePreview(preview)
    setSectionOrder(normalizeSectionOrder(getTemplateSectionOrder(activeProject.template)))
    setHeroVariants([])
    setPreviewEditMode(false)
  }, [activeProjectId, activeProject, language, preview, result])

  const currentPreview = editablePreview ?? preview
  const previewClasses = getTemplatePreviewClasses(activeProject?.template ?? 'saas')

  const updateProject = (projectId: string, updater: (project: Project) => Project) => {
    setProjects((prev) => prev.map((project) => (project.id === projectId ? updater(project) : project)))
  }

  const submitHiddenDownload = (action: string, fields: Record<string, string>) => {
    const frameName = 'download-frame'
    let frame = document.querySelector(`iframe[name="${frameName}"]`) as HTMLIFrameElement | null
    if (!frame) {
      frame = document.createElement('iframe')
      frame.name = frameName
      frame.style.display = 'none'
      document.body.appendChild(frame)
    }

    const form = document.createElement('form')
    form.method = 'POST'
    form.action = action
    form.target = frameName

    for (const [key, value] of Object.entries(fields)) {
      const input = document.createElement('textarea')
      input.name = key
      input.value = value
      form.appendChild(input)
    }

    document.body.appendChild(form)
    form.submit()
    form.remove()
  }

  const startCheckout = async (packId: BillingPackId) => {
    if (!accountUser) {
      setError(t.loginRequiredCredits)
      return
    }
    if (!stripeCheckoutConfigured) {
      setError(t.stripeCheckoutUnavailable)
      return
    }
    setCheckoutLoadingPack(packId)
    setBillingMessage('')
    setError('')
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packId }),
      })
      const data = (await res.json().catch(() => ({}))) as JsonRecord
      const errorMessage = typeof data.error === 'string' ? data.error : t.failedGeneric
      if (!res.ok) throw new Error(errorMessage)

      const url = typeof data.url === 'string' ? data.url : ''
      if (!url) throw new Error(t.failedGeneric)
      window.location.href = url
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedGeneric)
    } finally {
      setCheckoutLoadingPack(null)
    }
  }

  const startSubscriptionCheckout = async (planId: SubscriptionPlanId) => {
    if (!accountUser) {
      setError(t.loginRequiredCredits)
      return
    }
    if (!stripeSubscriptionsConfigured) {
      setError(t.stripeSubscriptionsUnavailable)
      return
    }
    setSubscriptionCheckoutLoading(planId)
    setError('')
    setBillingMessage('')
    try {
      const res = await fetch('/api/billing/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId }),
      })
      const data = (await res.json().catch(() => ({}))) as JsonRecord
      const errorMessage = typeof data.error === 'string' ? data.error : t.failedGeneric
      if (!res.ok) throw new Error(errorMessage)

      const url = typeof data.url === 'string' ? data.url : ''
      if (!url) throw new Error(t.failedGeneric)
      window.location.href = url
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedGeneric)
    } finally {
      setSubscriptionCheckoutLoading(null)
    }
  }

  const openBillingPortal = async () => {
    if (!accountUser) {
      setError(t.loginRequiredCredits)
      return
    }
    if (!hasPaidSubscription) {
      setError(t.noStripeCustomer)
      return
    }
    setBillingPortalLoading(true)
    setError('')
    try {
      const res = await fetch('/api/billing/portal', {
        method: 'POST',
      })
      const data = (await res.json().catch(() => ({}))) as JsonRecord
      const errorMessage = typeof data.error === 'string' ? data.error : t.failedGeneric
      if (!res.ok) throw new Error(errorMessage)
      const url = typeof data.url === 'string' ? data.url : ''
      if (!url) throw new Error(t.failedGeneric)
      window.location.href = url
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedGeneric)
    } finally {
      setBillingPortalLoading(false)
    }
  }

  const skipBillingModal = () => {
    setBillingModalOpen(false)
    localStorage.setItem(BILLING_MODAL_DISMISSED_KEY, '1')
  }

  const openBillingModal = () => {
    if (!accountUser) {
      setError(t.loginRequiredCredits)
      return
    }
    setBillingModalOpen(true)
    localStorage.removeItem(BILLING_MODAL_DISMISSED_KEY)
  }

  const claimTrial = async () => {
    if (!accountUser) {
      setError(t.loginRequiredCredits)
      return
    }
    setTrialLoading(true)
    setError('')
    setBillingMessage('')
    try {
      const res = await fetch('/api/billing/trial', {
        method: 'POST',
      })
      const data = (await res.json().catch(() => ({}))) as JsonRecord
      const errorMessage = typeof data.error === 'string' ? data.error : t.failedGeneric
      if (!res.ok) throw new Error(errorMessage)

      const claimed = Boolean(data.claimed)
      const balance = typeof data.balance === 'number' ? data.balance : walletBalance ?? 0
      setWalletBalance(balance)
      setTrialClaimed(true)
      setTrialAvailable(claimed ? true : trialAvailable)
      setBillingMessage(claimed ? t.trialClaimedMessage : t.trialAlreadyClaimedMessage)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedGeneric)
    } finally {
      setTrialLoading(false)
    }
  }

  const generate = async () => {
    if (!accountUser) {
      setError(t.loginRequiredGenerate)
      return
    }
    if (!idea.trim()) return

    setLoading(true)
    setLanguageLoading(false)
    setError('')
    setBillingMessage('')
    setCopied(false)
    setLanguage('en')

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea,
          model,
          tone,
          template,
          seoMode,
          keywordIntent,
          competitorUrl,
          competitorNotes,
          brandVoice,
        }),
      })

      const data = (await res.json()) as JsonRecord
      if (typeof data.balance === 'number') {
        setWalletBalance(data.balance)
      }
      if (Boolean(data.trialApplied)) {
        setTrialAvailable(false)
      }
      const errorMessage = typeof data.error === 'string' ? data.error : t.failedGeneric
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error(t.loginRequiredGenerate)
        }
        if (res.status === 402) {
          throw new Error(t.insufficientCredits)
        }
        throw new Error(errorMessage)
      }

      const generatedText = typeof data.text === 'string' ? data.text : ''
      const generatedTitle =
        typeof data.title === 'string' && data.title.trim()
          ? data.title.trim()
          : idea.trim().slice(0, 64)

      const tags = cleanTags(data.tags, [
        template,
        tone,
        model,
        seoMode ? 'seo' : '',
        competitorUrl.trim() || competitorNotes.trim() ? 'competitive' : '',
      ])
      const newProject: Project = {
        id: createId(),
        title: generatedTitle || t.untitledProject,
        idea: idea.trim(),
        createdAt: new Date().toISOString(),
        tags,
        pinned: false,
        model,
        tone,
        template,
        seoMode,
        keywordIntent: keywordIntent.trim(),
        competitorUrl: competitorUrl.trim(),
        competitorNotes: competitorNotes.trim(),
        brandVoice: { ...brandVoice },
        adsPack: undefined,
        variants: {
          en: generatedText,
        },
      }

      setProjects((prev) => [newProject, ...prev].slice(0, 80))
      setActiveProjectId(newProject.id)
      setViewTab('copy')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedGeneric)
    } finally {
      setLoading(false)
    }
  }

  const generateAdsPack = async () => {
    if (!accountUser || !activeProject || !result.trim()) return

    setAdsPackLoading(true)
    setError('')
    try {
      const res = await fetch('/api/ads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: activeProject.idea,
          text: result,
          model,
          tone: activeProject.tone,
          template: activeProject.template,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as JsonRecord
      const errorMessage = typeof data.error === 'string' ? data.error : t.failedAdsPack
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error(t.loginRequiredGenerate)
        }
        if (res.status === 402) {
          throw new Error(t.insufficientCredits)
        }
        throw new Error(errorMessage)
      }

      if (typeof data.balance === 'number') {
        setWalletBalance(data.balance)
      }

      const packRaw = data.pack
      if (!packRaw || typeof packRaw !== 'object') {
        throw new Error(t.failedAdsPack)
      }

      const pack = parseProjectAdsPack(packRaw)
      if (!pack) {
        throw new Error(t.failedAdsPack)
      }

      updateProject(activeProject.id, (project) => ({
        ...project,
        adsPack: pack,
      }))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedAdsPack)
    } finally {
      setAdsPackLoading(false)
    }
  }

  const copyAdsPack = async () => {
    if (!activeProject?.adsPack) return
    const text = [
      `${t.adsPackGoogle}:`,
      ...activeProject.adsPack.google.map((line) => `- ${line}`),
      '',
      `${t.adsPackMeta}:`,
      ...activeProject.adsPack.meta.map((line) => `- ${line}`),
      '',
      `${t.adsPackTikTok}:`,
      ...activeProject.adsPack.tiktok.map((line) => `- ${line}`),
    ].join('\n')

    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError(t.failedCopy)
    }
  }

  const translateResult = async (targetLanguage: Language) => {
    if (!activeProject || !baseResult.trim()) return

    const cached = activeProject.variants[targetLanguage]
    if (cached) {
      setLanguage(targetLanguage)
      return
    }

    setLanguage(targetLanguage)
    setLanguageLoading(true)
    setError('')

    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: baseResult,
          language: targetLanguage,
        }),
      })

      const data = (await res.json()) as JsonRecord
      const errorMessage = typeof data.error === 'string' ? data.error : t.failedTranslate
      if (!res.ok) throw new Error(errorMessage)
      const translated = typeof data.text === 'string' ? data.text : ''

      updateProject(activeProject.id, (project) => ({
        ...project,
        variants: {
          ...project.variants,
          [targetLanguage]: translated,
        },
      }))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedTranslate)
    } finally {
      setLanguageLoading(false)
    }
  }

  const copyToClipboard = async (event?: MouseEvent<HTMLButtonElement>) => {
    event?.preventDefault()
    if (!result.trim()) return

    try {
      await navigator.clipboard.writeText(result)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError(t.failedCopy)
    }
  }

  const downloadPDF = (event?: MouseEvent<HTMLButtonElement>) => {
    event?.preventDefault()
    if (!result.trim()) return

    try {
      setError('')
      submitHiddenDownload('/api/pdf', {
        text: result,
      })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedPdf)
    }
  }

  const downloadExport = (
    format: 'txt' | 'docx' | 'notion' | 'webflow',
    event?: MouseEvent<HTMLButtonElement>
  ) => {
    event?.preventDefault()
    if (!activeProject || !result.trim()) return

    try {
      setError('')
      submitHiddenDownload('/api/export', {
        format,
        title: activeProject.title,
        text: result,
      })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedExport)
    }
  }

  const copyAll = async () => {
    if (!result.trim()) return
    try {
      const html = `
        <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.55; color: #111;">
          ${markdownToHtml(result)}
        </div>
      `.trim()
      const plainText = markdownToDocText(result)
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([plainText], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' }),
        }),
      ])
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      try {
        await navigator.clipboard.writeText(markdownToDocText(result))
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      } catch {
        setError(t.failedCopyAll)
      }
    }
  }

  const updatePreviewField = <K extends keyof PreviewModel>(field: K, value: PreviewModel[K]) => {
    setEditablePreview((prev) => {
      if (!prev) return prev
      return { ...prev, [field]: value }
    })
  }

  const updatePreviewFeature = (index: number, value: string) => {
    setEditablePreview((prev) => {
      if (!prev) return prev
      const nextFeatures = [...prev.features]
      nextFeatures[index] = value
      return { ...prev, features: nextFeatures }
    })
  }

  const applyPreviewEdits = () => {
    if (!activeProject || !editablePreview) return
    const nextText = previewToMarkdown(editablePreview)
    updateProject(activeProject.id, (project) => ({
      ...project,
      variants: {
        ...project.variants,
        [language]: nextText,
      },
    }))
  }

  const resetPreviewEdits = () => {
    setEditablePreview(preview)
    setHeroVariants([])
  }

  const reorderSections = (from: PreviewSectionId, to: PreviewSectionId) => {
    if (from === to) return
    setSectionOrder((prev) => {
      const list = normalizeSectionOrder(prev)
      const fromIndex = list.indexOf(from)
      const toIndex = list.indexOf(to)
      if (fromIndex < 0 || toIndex < 0) return list
      const next = [...list]
      const [moved] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, moved)
      return next
    })
  }

  const refinePreviewSection = async (
    section: PreviewSectionId,
    instruction: string
  ) => {
    if (!editablePreview) return

    let sectionContent = ''
    if (section === 'hero') {
      sectionContent = `${editablePreview.title}\n${editablePreview.subtitle}`
    } else if (section === 'benefits') {
      sectionContent = editablePreview.features.map((item) => `- ${item}`).join('\n')
    } else if (section === 'proof') {
      sectionContent = editablePreview.proof
    } else if (section === 'cta') {
      sectionContent = `${editablePreview.cta}\n${editablePreview.ctaUrl}`
    } else {
      sectionContent = editablePreview.links
        .map((item) => `${item.label}: ${item.href}`)
        .join('\n')
    }

    setSectionAiLoading((prev) => ({ ...prev, [section]: true }))
    setError('')

    try {
      const res = await fetch('/api/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section,
          instruction,
          content: sectionContent,
          model,
        }),
      })
      const data = (await res.json()) as JsonRecord
      const errorMessage = typeof data.error === 'string' ? data.error : t.failedGeneric
      if (!res.ok) throw new Error(errorMessage)

      const text = typeof data.text === 'string' ? data.text.trim() : ''
      if (!text) return

      if (section === 'hero') {
        const split = text
          .split('\n')
          .map((line: string) => line.trim())
          .filter(Boolean)
        const nextTitle = split[0] || editablePreview.title
        const nextSubtitle = split.slice(1).join(' ') || editablePreview.subtitle
        setEditablePreview((prev) =>
          prev ? { ...prev, title: stripInlineMarkdown(nextTitle), subtitle: stripInlineMarkdown(nextSubtitle) } : prev
        )
        return
      }

      if (section === 'benefits') {
        const refined = parseBenefitsFromRefinedText(text).map(stripInlineMarkdown)
        setEditablePreview((prev) => (prev ? { ...prev, features: refined } : prev))
        return
      }

      if (section === 'proof') {
        setEditablePreview((prev) => (prev ? { ...prev, proof: stripInlineMarkdown(text) } : prev))
        return
      }

      if (section === 'cta') {
        const urlMatch = text.match(/https?:\/\/[^\s)]+/i)
        const cleanedCta = stripInlineMarkdown(text.replace(/https?:\/\/[^\s)]+/gi, '').trim())
        setEditablePreview((prev) =>
          prev
            ? {
                ...prev,
                cta: cleanedCta || prev.cta,
                ctaUrl: urlMatch?.[0] || prev.ctaUrl,
              }
            : prev
        )
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedGeneric)
    } finally {
      setSectionAiLoading((prev) => ({ ...prev, [section]: false }))
    }
  }

  const generateHeroVariants = async () => {
    if (!activeProject || !editablePreview) return
    setHeroVariantsLoading(true)
    setError('')
    try {
      const res = await fetch('/api/variants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: activeProject.idea,
          template: activeProject.template,
          tone: activeProject.tone,
          title: editablePreview.title,
          subtitle: editablePreview.subtitle,
          cta: editablePreview.cta,
          model,
        }),
      })
      const data = (await res.json()) as JsonRecord
      const errorMessage = typeof data.error === 'string' ? data.error : t.failedGeneric
      if (!res.ok) throw new Error(errorMessage)
      const variants = Array.isArray(data.variants) ? data.variants : []
      setHeroVariants(
        variants
          .map((item) => ({
            title: typeof item?.title === 'string' ? item.title : '',
            subtitle: typeof item?.subtitle === 'string' ? item.subtitle : '',
            cta: typeof item?.cta === 'string' ? item.cta : '',
          }))
          .filter((item) => item.title && item.subtitle && item.cta)
          .slice(0, 3)
      )
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.failedGeneric)
    } finally {
      setHeroVariantsLoading(false)
    }
  }

  const applyHeroVariant = (variant: HeroVariant) => {
    setEditablePreview((prev) =>
      prev
        ? {
            ...prev,
            title: stripInlineMarkdown(variant.title),
            subtitle: stripInlineMarkdown(variant.subtitle),
            cta: stripInlineMarkdown(variant.cta),
          }
        : prev
    )
  }

  const togglePin = (projectId: string) => {
    updateProject(projectId, (project) => ({ ...project, pinned: !project.pinned }))
  }

  const duplicateProject = (projectId: string) => {
    const source = projects.find((project) => project.id === projectId)
    if (!source) return

    const copy: Project = {
      ...source,
      id: createId(),
      title: `${source.title} (${t.projectCopySuffix})`,
      createdAt: new Date().toISOString(),
      pinned: false,
      variants: { ...source.variants },
    }

    setProjects((prev) => [copy, ...prev].slice(0, 80))
    setActiveProjectId(copy.id)
  }

  const deleteProject = (projectId: string) => {
    setProjects((prev) => {
      const next = prev.filter((project) => project.id !== projectId)
      if (activeProjectId === projectId) {
        setActiveProjectId(next[0]?.id ?? null)
      }
      return next
    })
  }

  const selectProject = (project: Project) => {
    setActiveProjectId(project.id)
    setViewTab('copy')
    if (project.variants[language]) return
    if (project.variants.en) setLanguage('en')
  }

  const applyProjectSettingsToForm = () => {
    if (!activeProject) return
    setIdea(activeProject.idea)
    setModel(activeProject.model?.trim() ? activeProject.model : 'gpt-4o-mini')
    setTone(activeProject.tone)
    setTemplate(activeProject.template)
    setSeoMode(activeProject.seoMode)
    setKeywordIntent(activeProject.keywordIntent)
    setCompetitorUrl(activeProject.competitorUrl ?? '')
    setCompetitorNotes(activeProject.competitorNotes ?? '')
    setBrandVoice({ ...activeProject.brandVoice })
  }

  const resetGenerationForm = () => {
    setIdea('')
    setModel('gpt-4o-mini')
    setTone('friendly')
    setTemplate('saas')
    setSeoMode(false)
    setKeywordIntent('')
    setCompetitorUrl('')
    setCompetitorNotes('')
    setBrandVoice({ ...defaultBrandVoice })
    setAdvancedOpen(false)
    setLanguage('en')
    setViewTab('copy')
    setActiveProjectId(null)
    localStorage.removeItem(ACTIVE_PROJECT_STORAGE_KEY)
    setCopied(false)
    setError('')
    setBillingMessage('')
    setEditablePreview(null)
    setPreviewEditMode(false)
    setHeroVariants([])
    setSectionAiLoading({})
  }

  const handleGenerateSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void generate()
  }

  return (
    <div className="relative min-h-screen overflow-x-clip px-4 py-8 text-slate-100 sm:px-6 sm:py-10">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_14%_10%,rgba(245,158,11,0.2),transparent_35%),radial-gradient(circle_at_86%_20%,rgba(34,211,238,0.16),transparent_36%),radial-gradient(circle_at_50%_95%,rgba(59,130,246,0.14),transparent_42%)]" />
      <div className="pointer-events-none absolute left-[-140px] top-[20%] h-72 w-72 rounded-full bg-amber-400/10 blur-3xl" />
      <div className="pointer-events-none absolute right-[-120px] top-[55%] h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />

      <header className="sticky top-3 z-30 mx-auto mb-6 w-full max-w-[1440px] rounded-2xl border border-white/12 bg-black/30 p-3 shadow-[0_18px_60px_rgba(0,0,0,0.4)] backdrop-blur-xl sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.16em] text-amber-100/80">{t.navQuick}</p>
            <Link href="/" className="mt-1 inline-block line-clamp-1 text-sm text-slate-300 transition hover:text-white">
              AI Landing Generator
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { href: '/about', label: t.navAbout },
              { href: '/projects', label: t.navProjects },
              { href: '/cabinet', label: t.navAccount },
              { href: '/subscription', label: t.navSubscription },
              { href: '/support', label: t.navSupport },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full border px-3 py-1.5 text-xs transition ${
                  pathname === item.href
                    ? 'border-amber-300/60 bg-amber-300/15 text-amber-100'
                    : 'border-white/15 bg-white/[0.03] text-slate-200 hover:border-amber-300/45 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <label className="ml-1 flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.03] px-2.5 py-1">
              <span className="text-[10px] uppercase tracking-[0.12em] text-slate-400">{t.interfaceLanguage}</span>
              <select
                value={uiLanguage}
                onChange={(event) => setUiLanguage(event.target.value as Language)}
                className="rounded-md border border-white/15 bg-black/45 px-2 py-1 text-xs text-white outline-none transition focus:border-amber-300/70"
              >
                {(['en', 'ru', 'uk'] as Language[]).map((lang) => (
                  <option key={`header-ui-${lang}`} value={lang} className="bg-neutral-900">
                    {outputLanguageLabels[uiLanguage][lang]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>

      <div className="relative mx-auto w-full max-w-[1440px] space-y-7">
        {showGeneratorSection ? (
          <section className="min-w-0 rounded-[32px] border border-white/12 bg-gradient-to-b from-white/[0.09] via-white/[0.05] to-white/[0.02] p-6 shadow-[0_30px_120px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:p-10">
          <div className="space-y-4 text-left">
            <span className="inline-flex rounded-full border border-amber-300/35 bg-amber-300/12 px-3 py-1 text-xs font-semibold tracking-[0.2em] text-amber-100">
              AI COPY STUDIO
            </span>
            <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
              AI Landing Generator
            </h1>
            <p className="max-w-2xl text-sm text-slate-300 sm:text-base">
              {t.appDescription}
            </p>
          </div>

          <div className="mt-7 rounded-2xl border border-cyan-300/25 bg-cyan-300/[0.06] p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-cyan-100/80">{t.creditsTitle}</p>
                <p className="mt-1 text-sm text-cyan-50/90">
                  {walletLoading ? t.walletLoading : `${walletBalance ?? 0} ${t.creditsUnit}`}
                </p>
              </div>
              {billingModalReady && !billingModalOpen && (
                <button
                  type="button"
                  onClick={openBillingModal}
                  className="glow-button ml-auto rounded-lg border border-amber-300/40 bg-amber-300/12 px-3 py-1.5 text-xs font-semibold text-amber-50 transition hover:bg-amber-300/22 sm:justify-self-end"
                  disabled={!accountUser}
                >
                  {t.acquireCredits}
                </button>
              )}
            </div>
            {!accountUser && <p className="mt-2 text-xs text-amber-200/90">{t.loginRequiredCredits}</p>}
          </div>

          <form onSubmit={handleGenerateSubmit} className="mt-8 space-y-4">
            <div className="rounded-2xl border border-white/12 bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.12em] text-slate-400">{t.briefSection}</p>
              <input
                ref={inputRef}
                className="mt-3 w-full rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-sm outline-none transition focus:border-amber-300/70 focus:bg-black/55"
                placeholder={t.ideaPlaceholder}
                value={idea}
                onChange={(event) => setIdea(event.target.value)}
              />
            </div>

            <div className="rounded-2xl border border-white/12 bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.12em] text-slate-400">{t.generationSetup}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className="space-y-2 text-xs uppercase tracking-[0.12em] text-slate-400">
                  {t.modelLabel}
                  <select
                    className="w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-sm text-white outline-none transition focus:border-amber-300/70"
                    value={model}
                    onChange={(event) => setModel(event.target.value)}
                  >
                    {modelOptions.map((option) => (
                      <option key={option} value={option} className="bg-neutral-900">
                        {option}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-2 text-xs uppercase tracking-[0.12em] text-slate-400">
                  {t.toneLabel}
                  <select
                    className="w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-sm text-white outline-none transition focus:border-amber-300/70"
                    value={tone}
                    onChange={(event) => setTone(event.target.value)}
                  >
                    {toneOptions.map((option) => (
                      <option key={option} value={option} className="bg-neutral-900">
                        {toneLabels[uiLanguage][option]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-2 text-xs uppercase tracking-[0.12em] text-slate-400">
                  {t.templateLabel}
                  <select
                    className="w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-sm text-white outline-none transition focus:border-amber-300/70"
                    value={template}
                    onChange={(event) => setTemplate(event.target.value)}
                  >
                    {templateOptions.map((option) => (
                      <option key={option} value={option} className="bg-neutral-900">
                        {templateLabels[uiLanguage][option]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-white/12 bg-black/20 p-4">
              <button
                type="button"
                onClick={() => setAdvancedOpen((prev) => !prev)}
                className="flex w-full items-center justify-between text-left"
              >
                <span className="text-xs uppercase tracking-[0.12em] text-slate-400">{t.advancedSettings}</span>
                <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-sm text-slate-200">
                  {advancedOpen ? '−' : '+'}
                </span>
              </button>

              {advancedOpen && (
                <div className="mt-3 space-y-3">
                  <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-xs uppercase tracking-[0.12em] text-slate-400">{t.seoMode}</p>
                      <button
                        type="button"
                        onClick={() => setSeoMode((prev) => !prev)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          seoMode
                            ? 'border border-amber-300/40 bg-amber-300/20 text-amber-100'
                            : 'border border-white/15 bg-white/5 text-slate-300'
                        }`}
                      >
                        {seoMode ? t.seoEnabled : t.seoDisabled}
                      </button>
                    </div>

                    {seoMode && (
                      <input
                        className="mt-3 w-full rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                        placeholder={t.seoIntentPlaceholder}
                        value={keywordIntent}
                        onChange={(event) => setKeywordIntent(event.target.value)}
                      />
                    )}
                  </div>

                  <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                    <p className="text-xs uppercase tracking-[0.12em] text-slate-400">{t.competitiveMode}</p>
                    <div className="mt-3 space-y-3">
                      <input
                        className="w-full rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                        placeholder={t.competitorUrlPlaceholder}
                        value={competitorUrl}
                        onChange={(event) => setCompetitorUrl(event.target.value)}
                      />
                      <textarea
                        className="h-20 w-full resize-none rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                        placeholder={t.competitorNotesPlaceholder}
                        value={competitorNotes}
                        onChange={(event) => setCompetitorNotes(event.target.value)}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                    <p className="text-xs uppercase tracking-[0.12em] text-slate-400">{t.brandVoice}</p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <input
                        className="rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                        placeholder={t.audiencePlaceholder}
                        value={brandVoice.audience}
                        onChange={(event) =>
                          setBrandVoice((prev) => ({ ...prev, audience: event.target.value }))
                        }
                      />
                      <input
                        className="rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                        placeholder={t.toneRulesPlaceholder}
                        value={brandVoice.toneRules}
                        onChange={(event) =>
                          setBrandVoice((prev) => ({ ...prev, toneRules: event.target.value }))
                        }
                      />
                      <input
                        className="rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                        placeholder={t.bannedWordsPlaceholder}
                        value={brandVoice.bannedWords}
                        onChange={(event) =>
                          setBrandVoice((prev) => ({ ...prev, bannedWords: event.target.value }))
                        }
                      />
                      <input
                        className="rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                        placeholder={t.valuePropsPlaceholder}
                        value={brandVoice.valueProps}
                        onChange={(event) =>
                          setBrandVoice((prev) => ({ ...prev, valueProps: event.target.value }))
                        }
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="rounded-xl bg-amber-300 px-6 py-3 text-sm font-semibold text-neutral-950 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={loading || walletLoading || !hasEnoughCredits || !accountUser}
              >
                {loading ? t.generating : t.generate}
              </button>
              {activeProject && (
                <button
                  type="button"
                  onClick={applyProjectSettingsToForm}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-slate-200 transition hover:bg-white/10"
                >
                  {t.useActiveSettings}
                </button>
              )}
              <button
                type="button"
                onClick={resetGenerationForm}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-slate-200 transition hover:bg-white/10"
                disabled={loading}
              >
                {t.resetForm}
              </button>
            </div>
            {!accountUser && <p className="text-xs text-amber-300">{t.loginRequiredGenerate}</p>}
            {accountUser && !walletLoading && !hasEnoughCredits && (
              <p className="text-xs text-amber-300">{t.insufficientCredits}</p>
            )}
          </form>

          {billingMessage && (
            <div className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
              {billingMessage}
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          {loading && (
            <div className="mt-6 space-y-3 rounded-2xl border border-white/12 bg-black/25 p-6">
              <p className="text-xs uppercase tracking-[0.14em] text-slate-400">{t.generating}</p>
              <div className="shimmer-line h-4 w-full rounded-md" />
              <div className="shimmer-line h-4 w-[92%] rounded-md" />
              <div className="shimmer-line h-4 w-[88%] rounded-md" />
              <div className="shimmer-line h-4 w-[80%] rounded-md" />
              <div className="shimmer-line h-4 w-[75%] rounded-md" />
            </div>
          )}

          {activeProject && result && (
            <div ref={resultRef} className="mt-6 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-lg font-semibold">{activeProject.title}</h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={copyToClipboard}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm transition hover:bg-white/10"
                  >
                    {copied ? t.copied : t.copy}
                  </button>
                  <button
                    type="button"
                    onClick={downloadPDF}
                    className="rounded-lg border border-emerald-300/30 bg-emerald-300/10 px-3 py-2 text-sm font-medium text-emerald-100 transition hover:bg-emerald-300/20"
                  >
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={(event) => downloadExport('docx', event)}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm transition hover:bg-white/10"
                  >
                    DOCX
                  </button>
                  <button
                    type="button"
                    onClick={(event) => downloadExport('txt', event)}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm transition hover:bg-white/10"
                  >
                    TXT
                  </button>
                  <button
                    type="button"
                    onClick={(event) => downloadExport('notion', event)}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm transition hover:bg-white/10"
                  >
                    {t.notionReady}
                  </button>
                  <button
                    type="button"
                    onClick={(event) => downloadExport('webflow', event)}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm transition hover:bg-white/10"
                  >
                    {t.webflowReady}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyAll()}
                    className="rounded-lg border border-cyan-300/30 bg-cyan-300/10 px-3 py-2 text-sm text-cyan-100 transition hover:bg-cyan-300/20"
                  >
                    {t.copyAll}
                  </button>
                  <button
                    type="button"
                    onClick={() => void generateAdsPack()}
                    disabled={adsPackLoading}
                    className="rounded-lg border border-amber-300/30 bg-amber-300/10 px-3 py-2 text-sm text-amber-100 transition hover:bg-amber-300/20 disabled:opacity-60"
                  >
                    {adsPackLoading ? t.adsPackGenerating : t.adsPackGenerate}
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-400">{t.docPasteHint}</p>

              <div className="space-y-3 rounded-xl border border-white/12 bg-black/25 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs uppercase tracking-[0.14em] text-slate-400">{t.adsPackTitle}</p>
                    <p className="text-xs text-slate-400">
                      {t.adsPackCost}: <span className="font-semibold">{currentAdsPackCost}</span> {t.creditsUnit}
                    </p>
                  </div>
                  {activeProject.adsPack && (
                    <button
                      type="button"
                      onClick={() => void copyAdsPack()}
                      className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs transition hover:bg-white/10"
                    >
                      {t.copyAdsPack}
                    </button>
                  )}
                </div>

                {activeProject.adsPack && (
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div className="rounded-lg border border-white/12 bg-black/35 p-3">
                      <p className="text-xs uppercase tracking-[0.12em] text-amber-200">{t.adsPackGoogle}</p>
                      <ul className="mt-2 space-y-1 text-xs text-slate-200">
                        {activeProject.adsPack.google.map((line, index) => (
                          <li key={`google-${index}`}>• {line}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg border border-white/12 bg-black/35 p-3">
                      <p className="text-xs uppercase tracking-[0.12em] text-amber-200">{t.adsPackMeta}</p>
                      <ul className="mt-2 space-y-1 text-xs text-slate-200">
                        {activeProject.adsPack.meta.map((line, index) => (
                          <li key={`meta-${index}`}>• {line}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg border border-white/12 bg-black/35 p-3">
                      <p className="text-xs uppercase tracking-[0.12em] text-amber-200">{t.adsPackTikTok}</p>
                      <ul className="mt-2 space-y-1 text-xs text-slate-200">
                        {activeProject.adsPack.tiktok.map((line, index) => (
                          <li key={`tiktok-${index}`}>• {line}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2 rounded-xl border border-white/12 bg-black/25 p-3">
                <p className="text-xs uppercase tracking-[0.14em] text-slate-400">{t.outputLanguage}</p>
                <div className="flex flex-wrap gap-2">
                  {(['en', 'uk', 'ru'] as Language[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => void translateResult(lang)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        language === lang
                          ? 'border-amber-300/70 bg-amber-300/20 text-amber-100'
                          : 'border-white/15 bg-white/5 text-slate-300 hover:border-amber-300/40 hover:text-white'
                      }`}
                      disabled={languageLoading}
                    >
                      {outputLanguageLabels[uiLanguage][lang]}
                    </button>
                  ))}
                </div>
                {languageLoading && (
                  <div className="space-y-2 pt-1">
                    <div className="shimmer-line h-3 w-[70%] rounded" />
                    <div className="shimmer-line h-3 w-[50%] rounded" />
                  </div>
                )}
              </div>

              <div className="space-y-2 rounded-xl border border-white/12 bg-black/25 p-3">
                <p className="text-xs uppercase tracking-[0.14em] text-slate-400">{t.view}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setViewTab('copy')}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      viewTab === 'copy'
                        ? 'border-amber-300/70 bg-amber-300/20 text-amber-100'
                        : 'border-white/15 bg-white/5 text-slate-300 hover:border-amber-300/40 hover:text-white'
                    }`}
                  >
                    {t.copyTab}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewTab('preview')}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      viewTab === 'preview'
                        ? 'border-amber-300/70 bg-amber-300/20 text-amber-100'
                        : 'border-white/15 bg-white/5 text-slate-300 hover:border-amber-300/40 hover:text-white'
                    }`}
                  >
                    {t.livePreview}
                  </button>
                </div>
              </div>

              {viewTab === 'copy' ? (
                <div className="rounded-2xl border border-neutral-200 bg-gradient-to-b from-white to-slate-50 text-black shadow-[0_20px_50px_rgba(0,0,0,0.12)]">
                  <div className="border-b border-neutral-200 bg-white/70 px-6 py-3 text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                    {t.copyTab}
                  </div>
                  <article className="landing-markdown px-6 py-6 sm:px-10 sm:py-8">
                    <ReactMarkdown>{result}</ReactMarkdown>
                  </article>
                </div>
              ) : (
                <div className="space-y-4 rounded-2xl border border-white/12 bg-black/25 p-6">
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/12 bg-black/25 p-3">
                    <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] uppercase tracking-[0.12em] text-slate-300">
                      {t.templatePreset}:{' '}
                      {templateLabels[uiLanguage][
                        (activeProject.template as (typeof templateOptions)[number]) || 'saas'
                      ] || activeProject.template}
                    </span>
                    <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] uppercase tracking-[0.12em] text-slate-400">
                      {t.dragHint}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewEditMode((prev) => !prev)}
                      className="rounded-full border border-amber-300/35 bg-amber-300/10 px-3 py-1 text-xs text-amber-100 transition hover:bg-amber-300/20"
                    >
                      {t.editPreview}
                    </button>
                    <button
                      type="button"
                      onClick={applyPreviewEdits}
                      className="rounded-full border border-cyan-300/35 bg-cyan-300/10 px-3 py-1 text-xs text-cyan-100 transition hover:bg-cyan-300/20 disabled:opacity-50"
                      disabled={!previewEditMode}
                    >
                      {t.applyPreviewEdits}
                    </button>
                    <button
                      type="button"
                      onClick={resetPreviewEdits}
                      className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs transition hover:bg-white/10"
                    >
                      {t.resetPreviewEdits}
                    </button>
                  </div>

                  {sectionOrder.map((sectionId) => (
                    <div
                      key={sectionId}
                      draggable
                      onDragStart={() => setDraggingSection(sectionId)}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => {
                        if (!draggingSection) return
                        reorderSections(draggingSection, sectionId)
                        setDraggingSection(null)
                      }}
                      onDragEnd={() => setDraggingSection(null)}
                      className={`rounded-2xl border p-6 ${sectionId === 'hero' ? previewClasses.hero : previewClasses.section}`}
                    >
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs uppercase tracking-[0.16em] text-slate-300">
                          {sectionId === 'hero'
                            ? t.hero
                            : sectionId === 'benefits'
                              ? t.benefits
                              : sectionId === 'proof'
                                ? t.socialProof
                                : sectionId === 'cta'
                                  ? 'CTA'
                                  : t.quickLinks}
                        </p>
                        {sectionId !== 'links' && (
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void refinePreviewSection(sectionId, 'Make this section shorter, clearer, and less repetitive.')
                              }
                              className="rounded-full border border-white/15 bg-white/5 px-2 py-1 text-[11px] transition hover:bg-white/10"
                              disabled={Boolean(sectionAiLoading[sectionId])}
                            >
                              {t.aiShorter}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void refinePreviewSection(sectionId, 'Make this section punchier and more emotionally engaging.')
                              }
                              className="rounded-full border border-white/15 bg-white/5 px-2 py-1 text-[11px] transition hover:bg-white/10"
                              disabled={Boolean(sectionAiLoading[sectionId])}
                            >
                              {t.aiPunchier}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void refinePreviewSection(sectionId, 'Make this section more specific with concrete benefits.')
                              }
                              className="rounded-full border border-white/15 bg-white/5 px-2 py-1 text-[11px] transition hover:bg-white/10"
                              disabled={Boolean(sectionAiLoading[sectionId])}
                            >
                              {t.aiSpecific}
                            </button>
                          </div>
                        )}
                      </div>

                      {sectionId === 'hero' && (
                        <div className="space-y-3">
                          {previewEditMode ? (
                            <>
                              <textarea
                                className="w-full resize-y rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-2xl font-bold outline-none transition focus:border-amber-300/70"
                                rows={2}
                                value={currentPreview.title}
                                onChange={(event) => updatePreviewField('title', event.target.value)}
                              />
                              <textarea
                                className="w-full resize-y rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-base outline-none transition focus:border-amber-300/70"
                                rows={4}
                                value={currentPreview.subtitle}
                                onChange={(event) => updatePreviewField('subtitle', event.target.value)}
                              />
                            </>
                          ) : (
                            <>
                              <h3 className="text-3xl font-bold tracking-tight">{currentPreview.title}</h3>
                              <p className="max-w-2xl text-slate-300">{currentPreview.subtitle}</p>
                            </>
                          )}

                          <div className="flex flex-wrap gap-2">
                            {previewEditMode ? (
                              <>
                                <input
                                  className="min-w-[220px] flex-1 rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                                  value={currentPreview.cta}
                                  onChange={(event) => updatePreviewField('cta', event.target.value)}
                                />
                                <input
                                  className="min-w-[220px] flex-1 rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                                  value={currentPreview.ctaUrl}
                                  onChange={(event) => updatePreviewField('ctaUrl', event.target.value)}
                                  placeholder="https://..."
                                />
                              </>
                            ) : currentPreview.ctaUrl ? (
                              <a
                                href={currentPreview.ctaUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex rounded-xl bg-amber-300 px-4 py-2 text-sm font-semibold text-neutral-950 transition hover:bg-amber-200"
                              >
                                {currentPreview.cta}
                              </a>
                            ) : (
                              <button
                                type="button"
                                className="rounded-xl bg-amber-300 px-4 py-2 text-sm font-semibold text-neutral-950"
                              >
                                {currentPreview.cta}
                              </button>
                            )}
                          </div>

                          <div className="rounded-xl border border-white/12 bg-black/25 p-3">
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <p className="text-xs uppercase tracking-[0.14em] text-slate-400">{t.heroVariants}</p>
                              <button
                                type="button"
                                onClick={() => void generateHeroVariants()}
                                className="rounded-full border border-amber-300/35 bg-amber-300/10 px-2.5 py-1 text-[11px] text-amber-100 transition hover:bg-amber-300/20 disabled:opacity-50"
                                disabled={heroVariantsLoading}
                              >
                                {heroVariantsLoading ? t.generating : t.generateVariants}
                              </button>
                            </div>
                            {heroVariants.length > 0 && (
                              <div className="grid gap-2 sm:grid-cols-3">
                                {heroVariants.map((variant, index) => (
                                  <div
                                    key={`${variant.title}-${index}`}
                                    className="rounded-lg border border-white/10 bg-black/25 p-3"
                                  >
                                    <p className="line-clamp-2 text-sm font-semibold">{variant.title}</p>
                                    <p className="mt-1 line-clamp-3 text-xs text-slate-300">{variant.subtitle}</p>
                                    <button
                                      type="button"
                                      onClick={() => applyHeroVariant(variant)}
                                      className="mt-2 rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[11px] transition hover:bg-white/10"
                                    >
                                      {t.applyVariant}
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {sectionId === 'benefits' && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          {currentPreview.features.map((feature, index) => (
                            <div
                              key={`${feature}-${index}`}
                              className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-slate-200"
                            >
                              {previewEditMode ? (
                                <textarea
                                  className="w-full resize-y rounded-md border border-white/15 bg-black/35 px-2 py-1.5 outline-none transition focus:border-amber-300/70"
                                  rows={3}
                                  value={feature}
                                  onChange={(event) => updatePreviewFeature(index, event.target.value)}
                                />
                              ) : (
                                feature
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {sectionId === 'proof' && (
                        <>
                          {previewEditMode ? (
                            <textarea
                              className="w-full resize-y rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                              rows={4}
                              value={currentPreview.proof}
                              onChange={(event) => updatePreviewField('proof', event.target.value)}
                            />
                          ) : (
                            <p className="text-sm text-cyan-100">{currentPreview.proof}</p>
                          )}
                        </>
                      )}

                      {sectionId === 'cta' && (
                        <div className="space-y-3">
                          {previewEditMode ? (
                            <>
                              <input
                                className="w-full rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                                value={currentPreview.cta}
                                onChange={(event) => updatePreviewField('cta', event.target.value)}
                              />
                              <input
                                className="w-full rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                                value={currentPreview.ctaUrl}
                                onChange={(event) => updatePreviewField('ctaUrl', event.target.value)}
                                placeholder="https://..."
                              />
                            </>
                          ) : currentPreview.ctaUrl ? (
                            <a
                              href={currentPreview.ctaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex rounded-xl bg-amber-300 px-4 py-2 text-sm font-semibold text-neutral-950 transition hover:bg-amber-200"
                            >
                              {currentPreview.cta}
                            </a>
                          ) : (
                            <span className="inline-flex rounded-xl bg-amber-300 px-4 py-2 text-sm font-semibold text-neutral-950">
                              {currentPreview.cta}
                            </span>
                          )}
                        </div>
                      )}

                      {sectionId === 'links' && (
                        <div className="space-y-3">
                          {previewEditMode && (
                            <button
                              type="button"
                              onClick={() =>
                                setEditablePreview((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        links: [...prev.links, { label: 'New Link', href: 'https://example.com' }],
                                      }
                                    : prev
                                )
                              }
                              className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-xs transition hover:bg-white/10"
                            >
                              + Link
                            </button>
                          )}
                          <div className="flex flex-wrap gap-2">
                            {currentPreview.links.map((link, index) =>
                              previewEditMode ? (
                                <div
                                  key={`${link.label}-${index}`}
                                  className="flex min-w-[260px] flex-1 gap-2 rounded-lg border border-white/10 bg-black/25 p-2"
                                >
                                  <input
                                    className="min-w-0 flex-1 rounded-md border border-white/15 bg-black/30 px-2 py-1 text-xs outline-none"
                                    value={link.label}
                                    onChange={(event) =>
                                      setEditablePreview((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              links: prev.links.map((item, idx) =>
                                                idx === index ? { ...item, label: event.target.value } : item
                                              ),
                                            }
                                          : prev
                                      )
                                    }
                                  />
                                  <input
                                    className="min-w-0 flex-1 rounded-md border border-white/15 bg-black/30 px-2 py-1 text-xs outline-none"
                                    value={link.href}
                                    onChange={(event) =>
                                      setEditablePreview((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              links: prev.links.map((item, idx) =>
                                                idx === index ? { ...item, href: event.target.value } : item
                                              ),
                                            }
                                          : prev
                                      )
                                    }
                                  />
                                </div>
                              ) : (
                                <a
                                  key={`${link.label}-${link.href}`}
                                  href={link.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="rounded-lg border border-amber-300/35 bg-amber-300/10 px-3 py-1.5 text-xs text-amber-100 transition hover:bg-amber-300/20"
                                >
                                  {link.label}
                                </a>
                              )
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          </section>
        ) : null}

        {showAboutSection ? (
          <section className="rounded-[28px] border border-white/12 bg-gradient-to-b from-white/[0.08] via-white/[0.04] to-white/[0.02] p-5 shadow-[0_26px_90px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-6">
            <div className="rounded-2xl border border-amber-300/28 bg-amber-300/[0.08] p-4 sm:p-5">
              <p className="text-xs uppercase tracking-[0.14em] text-amber-100/80">{t.aboutService}</p>
              <h2 className="mt-2 text-2xl font-semibold text-white sm:text-3xl">{t.aboutServiceWindowTitle}</h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-200">{aboutContent.intro}</p>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {aboutContent.sections.map((section) => (
                <article key={section.title} className="rounded-xl border border-white/12 bg-white/[0.03] p-4">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-amber-200">{section.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-200">{section.text}</p>
                  {section.points && section.points.length > 0 ? (
                    <ul className="mt-3 space-y-1.5 text-sm text-slate-300">
                      {section.points.map((point) => (
                        <li key={point}>• {point}</li>
                      ))}
                    </ul>
                  ) : null}
                </article>
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-cyan-300/35 bg-cyan-300/[0.08] p-4">
              <p className="text-xs uppercase tracking-[0.12em] text-cyan-200">{t.shortVersionLabel}</p>
              <p className="mt-2 text-sm leading-relaxed text-cyan-100">{aboutContent.shortVersion}</p>
            </div>
          </section>
        ) : null}

        {showAccountCard || showProjectsCard || showSupportCard ? (
          <aside className="min-w-0 space-y-5">
          {showAccountCard ? (
            <div
            id="account-section"
            className="scroll-mt-24 rounded-[28px] border border-white/12 bg-gradient-to-b from-white/[0.08] via-white/[0.04] to-white/[0.02] p-5 shadow-[0_26px_90px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-6"
          >
            <div className="rounded-2xl border border-amber-300/22 bg-amber-300/[0.07] p-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold">{t.accountTitle}</h2>
              <p className="text-xs text-slate-300">{t.accountDescription}</p>
            </div>

            {accountLoading ? (
              <p className="mt-3 text-xs text-slate-400">{t.authLoading}</p>
            ) : accountUser ? (
              <div className="mt-3 space-y-3">
                <div id="subscription-section" className="scroll-mt-24 rounded-lg border border-white/15 bg-black/30 p-3">
                  <p className="text-[11px] uppercase tracking-[0.12em] text-slate-400">{t.accountSignedInAs}</p>
                  <p className="mt-1 text-sm font-medium text-white">{accountUser.email}</p>
                </div>

                <div className="rounded-lg border border-white/15 bg-black/30 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] uppercase tracking-[0.12em] text-slate-400">{t.subscriptionLabel}</p>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] ${
                        !hasPaidSubscription
                          ? 'border-amber-300/40 bg-amber-300/10 text-amber-200'
                          : 'border-emerald-300/40 bg-emerald-300/10 text-emerald-200'
                      }`}
                    >
                      {!hasPaidSubscription
                        ? t.subscriptionCanceled
                        : t.subscriptionActive}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-300">
                    {accountUser.subscriptionPlan ?? 'free'}
                  </p>
                  <button
                    type="button"
                    onClick={() => void openBillingPortal()}
                    disabled={billingPortalLoading || !hasPaidSubscription}
                    className="mt-2 rounded-md border border-amber-300/40 bg-amber-300/10 px-2.5 py-1 text-xs text-amber-200 transition hover:bg-amber-300/20 disabled:opacity-60"
                  >
                    {billingPortalLoading ? t.authLoading : t.managingBilling}
                  </button>
                  {!hasPaidSubscription ? (
                    <p className="mt-2 text-[11px] text-slate-400">{t.noStripeCustomer}</p>
                  ) : null}
                </div>

                <div className="rounded-lg border border-white/15 bg-black/30 p-3">
                  <button
                    type="button"
                    onClick={() => setSubscriptionPlansOpen((prev) => !prev)}
                    className="flex w-full items-center justify-between rounded-md border border-white/12 bg-white/[0.03] px-3 py-2 text-left transition hover:border-amber-300/40"
                  >
                    <p className="text-[11px] uppercase tracking-[0.12em] text-slate-300">{t.subscriptionPlansTitle}</p>
                    <span className="text-lg font-semibold leading-none text-amber-200">
                      {subscriptionPlansOpen ? '−' : '+'}
                    </span>
                  </button>

                  {subscriptionPlansOpen ? (
                    <div className="mt-2 grid gap-2">
                      {!stripeSubscriptionsConfigured ? (
                        <p className="text-[11px] text-amber-200/90">{t.stripeNotConfiguredHint}</p>
                      ) : null}
                      {SUBSCRIPTION_PLANS.map((plan) => (
                        <div
                          key={`sub-plan-${plan.id}`}
                          className="rounded-md border border-white/12 bg-white/[0.03] p-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-white">{plan.label}</p>
                            <p className="text-sm font-semibold text-amber-100">{formatUsdCents(plan.amountUsdCents)}</p>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            {plan.monthlyCredits} {t.monthlyCreditsLabel}
                          </p>
                          <button
                            type="button"
                            onClick={() => void startSubscriptionCheckout(plan.id)}
                            disabled={
                              subscriptionCheckoutLoading === plan.id || !stripeSubscriptionsConfigured
                            }
                            className="mt-2 w-full rounded-md border border-amber-300/35 bg-amber-300/10 px-2 py-1.5 text-xs text-amber-100 transition hover:bg-amber-300/20 disabled:opacity-60"
                          >
                            {subscriptionCheckoutLoading === plan.id ? t.checkoutRedirecting : t.subscribeNow}
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>

                <p className="text-[11px] text-amber-100/85">{t.privateProjectsNote}</p>
                <button
                  type="button"
                  onClick={() => void logoutAccount()}
                  className="w-full rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs transition hover:bg-white/10"
                >
                  {t.authLogout}
                </button>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <p className="text-xs text-slate-300">{t.accountNoAuth}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className={`rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.1em] ${
                      authMode === 'login'
                        ? 'border-amber-300/60 bg-amber-300/20 text-amber-100'
                        : 'border-white/15 bg-white/5 text-slate-300'
                    }`}
                  >
                    {t.authLogin}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('register')}
                    className={`rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.1em] ${
                      authMode === 'register'
                        ? 'border-amber-300/60 bg-amber-300/20 text-amber-100'
                        : 'border-white/15 bg-white/5 text-slate-300'
                    }`}
                  >
                    {t.authRegister}
                  </button>
                </div>
                <form className="space-y-2" onSubmit={submitAuthForm}>
                  <input
                    type="email"
                    className="w-full rounded-md border border-white/15 bg-black/30 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                    placeholder={t.authEmailPlaceholder}
                    value={authEmail}
                    onChange={(event) => setAuthEmail(event.target.value)}
                  />
                  <input
                    type="password"
                    className="w-full rounded-md border border-white/15 bg-black/30 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
                    placeholder={t.authPasswordPlaceholder}
                    value={authPassword}
                    onChange={(event) => setAuthPassword(event.target.value)}
                  />
                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full rounded-md border border-amber-300/40 bg-amber-300/12 px-3 py-2 text-sm font-medium text-amber-100 transition hover:bg-amber-300/20 disabled:opacity-60"
                  >
                    {authSubmitting
                      ? t.authLoading
                      : authMode === 'login'
                        ? t.authSubmitLogin
                        : t.authSubmitRegister}
                  </button>
                </form>
              </div>
            )}
            </div>
          </div>
          ) : null}

          {showProjectsCard ? (
            <div
            id="projects-section"
            className="scroll-mt-24 rounded-[28px] border border-white/12 bg-gradient-to-b from-white/[0.08] via-white/[0.04] to-white/[0.02] p-5 shadow-[0_26px_90px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-6"
          >
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">{t.projects}</h2>
              <p className="text-xs text-slate-400">
                {t.projectsDescription}
              </p>
            </div>

            <input
              className="mt-4 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm outline-none transition focus:border-amber-300/70"
              placeholder={t.searchProjects}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />

            <div className="custom-scroll mt-4 max-h-[calc(100vh-320px)] space-y-3 overflow-y-auto pr-1.5">
              {filteredProjects.length === 0 && (
                <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-4 text-sm text-neutral-400">
                  {t.noProjects}
                </div>
              )}

              {filteredProjects.map((project) => {
                const isActive = project.id === activeProjectId
                return (
                  <div
                    key={project.id}
                    className={`rounded-xl border p-3 transition ${
                      isActive
                        ? 'border-amber-300/40 bg-amber-300/10'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/20'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectProject(project)}
                      className="w-full text-left"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="line-clamp-1 text-sm font-semibold">{project.title}</p>
                        {project.pinned && (
                          <span className="rounded-full border border-amber-300/40 bg-amber-300/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-amber-200">
                            {t.pinned}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-400">{project.idea}</p>
                      <p className="mt-2 text-[11px] text-slate-500">{formatDate(project.createdAt)}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {project.tags.map((tag) => (
                          <span
                            key={`${project.id}-${tag}`}
                            className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-slate-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </button>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => togglePin(project.id)}
                        className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-xs transition hover:bg-white/10"
                      >
                        {project.pinned ? t.unpin : t.pin}
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateProject(project.id)}
                        className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-xs transition hover:bg-white/10"
                      >
                        {t.duplicate}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProject(project.id)}
                        className="rounded-md border border-red-400/35 bg-red-500/10 px-2 py-1 text-xs text-red-200 transition hover:bg-red-500/20"
                      >
                        {t.delete}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
          ) : null}

          {showSupportCard ? (
            <div
            id="support-section"
            className="scroll-mt-24 rounded-[28px] border border-white/12 bg-gradient-to-b from-white/[0.08] via-white/[0.04] to-white/[0.02] p-5 shadow-[0_26px_90px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-6"
          >
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">{t.supportTitle}</h2>
              <p className="text-xs text-slate-400">{t.supportDescriptionCard}</p>
            </div>

            {accountUser ? (
              <div className="mt-4">
                <textarea
                  className="h-24 w-full resize-none rounded-md border border-white/15 bg-black/40 px-2.5 py-2 text-xs outline-none transition focus:border-amber-300/70"
                  placeholder={t.supportPlaceholder}
                  value={supportMessage}
                  onChange={(event) => setSupportMessage(event.target.value)}
                />
                <button
                  type="button"
                  onClick={() => void sendSupportRequest()}
                  disabled={supportSubmitting}
                  className="mt-2 w-full rounded-md border border-amber-300/35 bg-amber-300/10 px-2.5 py-1.5 text-xs text-amber-100 transition hover:bg-amber-300/20 disabled:opacity-60"
                >
                  {supportSubmitting ? t.authLoading : t.supportSend}
                </button>
                {supportStatus && <p className="mt-2 text-[11px] text-emerald-200">{supportStatus}</p>}
              </div>
            ) : (
              <p className="mt-4 text-xs text-slate-300">{t.accountNoAuth}</p>
            )}
          </div>
          ) : null}
        </aside>
        ) : null}
      </div>

      <footer className="relative mx-auto mt-6 w-full max-w-[1440px]">
        <div className="rounded-2xl border border-white/12 bg-black/25 px-4 py-3 backdrop-blur sm:px-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
            <Link className="transition hover:text-amber-200" href="/privacy-policy">
              {t.privacyPolicy}
            </Link>
            <span className="text-slate-500">-</span>
            <Link className="transition hover:text-amber-200" href="/terms-of-service">
              {t.termsOfService}
            </Link>
            <span className="text-slate-500">-</span>
            <Link className="transition hover:text-amber-200" href="/refund-policy">
              {t.refundPolicy}
            </Link>
          </div>
        </div>
      </footer>

      {billingModalReady && billingModalOpen && accountUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 py-8 backdrop-blur-md">
          <div className="relative w-full max-w-5xl rounded-3xl border border-amber-300/25 bg-neutral-950/95 p-5 shadow-[0_30px_100px_rgba(0,0,0,0.65)] sm:p-8">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-amber-100/80">{t.creditsTitle}</p>
                <p className="mt-1 text-sm text-slate-300">{t.creditsDescription}</p>
                <p className="mt-2 text-xs text-amber-100/80">
                  {t.creditsPerGeneration}: <span className="font-semibold">{currentModelCost}</span> {t.creditsUnit}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="rounded-lg border border-amber-300/30 bg-amber-400/10 px-3 py-2 text-right">
                  <p className="text-[11px] uppercase tracking-[0.12em] text-amber-100/75">{t.balanceLabel}</p>
                  <p className="text-base font-semibold text-amber-100">
                    {walletLoading ? t.walletLoading : `${walletBalance ?? 0} ${t.creditsUnit}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={skipBillingModal}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  {t.skipForNow}
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-amber-300/35 bg-amber-300/[0.08] p-4">
                <p className="text-lg font-semibold text-white">{t.trialTitle}</p>
                <p className="mt-1 text-xs text-amber-100/90">{t.trialSubtitle}</p>
                <p className="mt-4 text-2xl font-semibold text-amber-200">1 {t.creditsUnit}</p>
                <p className="mt-1 text-sm text-amber-100">$0.00</p>
                <button
                  type="button"
                  onClick={() => void claimTrial()}
                  disabled={trialLoading || trialClaimed}
                  className="glow-button mt-5 w-full rounded-lg border border-amber-300/45 bg-amber-300/15 px-3 py-2 text-sm font-semibold text-amber-50 transition hover:bg-amber-300/25 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {trialClaimed ? t.trialClaimedLabel : trialLoading ? t.checkoutRedirecting : t.claimTrial}
                </button>
              </div>

              {CREDIT_PACKS.map((pack) => (
                <div
                  key={pack.id}
                  className="rounded-2xl border border-white/15 bg-white/[0.03] p-4"
                >
                  <p className="text-lg font-semibold text-white">{t[packLabelKeys[pack.id]]}</p>
                  <p className="mt-1 text-sm text-neutral-300">
                    {pack.credits} {t.creditsUnit}
                  </p>
                  <p className="mt-4 text-2xl font-semibold text-amber-200">{formatUsdCents(pack.amountUsdCents)}</p>
                  <button
                    type="button"
                    onClick={() => void startCheckout(pack.id)}
                    disabled={checkoutLoadingPack === pack.id || !stripeCheckoutConfigured}
                    className="glow-button mt-5 w-full rounded-lg border border-amber-300/40 bg-amber-300/12 px-3 py-2 text-sm font-semibold text-amber-50 transition hover:bg-amber-300/22 disabled:cursor-wait disabled:opacity-65"
                  >
                    {checkoutLoadingPack === pack.id ? t.checkoutRedirecting : t.buyNow}
                  </button>
                </div>
              ))}
            </div>
            {!stripeCheckoutConfigured ? (
              <p className="mt-3 text-xs text-amber-200/90">{t.stripeNotConfiguredHint}</p>
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}
