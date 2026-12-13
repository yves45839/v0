"use client"

import Link from "next/link"
import { Info } from "lucide-react"
import { useI18n } from "@/lib/i18n/context"
import { AppSidebar } from "@/components/dashboard/app-sidebar"
import { Header } from "@/components/dashboard/header"

type Localized = { fr: string; en: string }
type PendingFeatureProps = {
  title: Localized
  description: Localized
  next?: { href: string; label: Localized }
}

export function PendingFeature({ title, description, next }: PendingFeatureProps) {
  const { locale } = useI18n()
  const lang = locale === "en" ? "en" : "fr"
  return (
    <section className="rounded-xl border border-border bg-card p-6" aria-labelledby="pending-feature-title">
      <div className="mb-4 flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Info className="h-4 w-4" aria-hidden="true" />
        {lang === "fr" ? "Module non disponible dans cette version bêta" : "Module unavailable in this beta"}
      </div>
      <h1 id="pending-feature-title" className="text-xl font-semibold text-foreground">{title[lang]}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description[lang]}</p>
      <p className="mt-3 text-sm text-muted-foreground">
        {lang === "fr" ? "Aucune donnée fictive ni opération simulée n’est présentée." : "No sample data or simulated operations are displayed."}
      </p>
      {next && <Link href={next.href} className="mt-5 inline-flex rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted">{next.label[lang]}</Link>}
    </section>
  )
}

export function PendingFeaturePage(props: PendingFeatureProps) {
  return (
    <div className="app-shell">
      <AppSidebar />
      <div className="app-shell-content">
        <Header />
        <main className="app-page"><PendingFeature {...props} /></main>
      </div>
    </div>
  )
}
