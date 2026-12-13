"use client"

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  Activity,
  Bell,
  Download,
  PanelLeft,
  Search,
  ShieldAlert,
  Wifi,
  WifiOff,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type {
  AccessEvent,
  DashboardKPIData,
  DashboardSystemStatus,
  Device,
  PresenceWeekData,
  PriorityAction,
  UpcomingLeaveItem,
} from "@/components/dashboard/types"

interface DashboardOverviewProps {
  systemStatus: DashboardSystemStatus
  kpiData: DashboardKPIData
  accessEvents: AccessEvent[]
  devices: Device[]
  priorityActions: PriorityAction[]
  presenceWeek: PresenceWeekData
  upcomingLeaves: UpcomingLeaveItem[]
  managerName: string | null
}

type IndustrialTone = "green" | "red" | "amber" | "blue"

const toneClass: Record<IndustrialTone, { text: string; bg: string; bar: string; mutedBg: string }> = {
  green: {
    text: "text-[#22c55e]",
    bg: "bg-[#22c55e]",
    bar: "bg-[#22c55e]",
    mutedBg: "bg-[#0d2a1a]",
  },
  red: {
    text: "text-[#ef4444]",
    bg: "bg-[#ef4444]",
    bar: "bg-[#ef4444]",
    mutedBg: "bg-[#2a0e0e]",
  },
  amber: {
    text: "text-[#f59e0b]",
    bg: "bg-[#f59e0b]",
    bar: "bg-[#f97316]",
    mutedBg: "bg-[#2a1e06]",
  },
  blue: {
    text: "text-[#60a5fa]",
    bg: "bg-[#60a5fa]",
    bar: "bg-[#60a5fa]",
    mutedBg: "bg-[#0d1e2e]",
  },
}

const dayLabels = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"]

function dispatchSidebarToggle() {
  window.dispatchEvent(new Event("securepoint:sidebar-toggle"))
}

function IndustrialHeader({
  systemStatus,
  managerName,
}: {
  systemStatus: DashboardSystemStatus
  managerName: string | null
}) {
  const router = useRouter()
  const [searchValue, setSearchValue] = useState("")
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  const statusCopy =
    systemStatus === "connected"
      ? "LIVE"
      : systemStatus === "syncing"
        ? "SYNC"
        : "HORS LIGNE"

  // Raccourci ⌘K / Ctrl+K → focus de l'input de recherche
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const isMac = navigator.platform.toLowerCase().includes("mac")
      const trigger = isMac ? event.metaKey : event.ctrlKey
      if (trigger && event.key.toLowerCase() === "k") {
        event.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [])

  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = searchValue.trim()
    if (!query) return
    router.push(`/access-logs?search=${encodeURIComponent(query)}`)
  }

  return (
    <div className="border-b border-[#1c2133] bg-[#0b0d13]">
      <div className="flex min-h-14 items-center justify-between gap-4 px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={dispatchSidebarToggle}
            aria-label="Ouvrir la navigation"
            className="flex size-8 shrink-0 items-center justify-center border border-[#1c2133] bg-[#1a1f2e] text-[#e2e8f0] transition hover:border-[#f97316]/60 hover:text-[#f97316]"
          >
            <PanelLeft className="size-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-[20px] font-bold uppercase leading-5 tracking-[0.08em] text-[#e2e8f0]">
              Dashboard
            </h1>
            <p className="mt-0.5 truncate font-mono text-[9px] uppercase tracking-[0.16em] text-[#4a5568]">
              Supervision Hikvision · {statusCopy} · MAJ recente
            </p>
          </div>
        </div>

        <div className="hidden min-w-0 items-center gap-3 md:flex">
          <form
            onSubmit={submitSearch}
            role="search"
            className="flex h-8 w-64 items-center gap-2 border border-[#1c2133] bg-[#1a1f2e] px-3 text-[#4a5568] focus-within:border-[#f97316]/60 focus-within:text-[#e2e8f0]"
          >
            <Search className="size-3 shrink-0" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Rechercher..."
              aria-label="Rechercher dans les pointages"
              className="min-w-0 flex-1 truncate border-0 bg-transparent text-xs text-[#e2e8f0] placeholder:text-[#4a5568] focus:outline-none"
            />
            <kbd className="font-mono text-[9px] uppercase text-[#4a5568]">⌘K</kbd>
          </form>
          <button
            type="button"
            aria-label="Notifications"
            className="flex size-8 items-center justify-center border border-[#1c2133] bg-[#1a1f2e] text-[#7a8599] transition hover:border-[#60a5fa]/60 hover:text-[#60a5fa]"
          >
            <Bell className="size-3.5" />
          </button>
          <Link
            href="/reports?period=today"
            className="inline-flex h-8 items-center gap-2 bg-[#f97316] px-4 font-display text-[12px] font-bold uppercase tracking-[0.12em] text-[#0b0d13] transition hover:bg-[#fb923c]"
          >
            <Download className="size-3" />
            Exporter le rapport
          </Link>
          <Link
            href="/profile"
            className="flex size-8 items-center justify-center bg-[#1e2a3a] font-display text-[11px] font-semibold uppercase text-[#60a5fa]"
            title={managerName ?? "Profil"}
          >
            {(managerName ?? "YO").slice(0, 2).toUpperCase()}
          </Link>
        </div>
      </div>
    </div>
  )
}

function KpiBlock({
  label,
  value,
  note,
  tone,
}: {
  label: string
  value: number | string
  note: string
  tone: IndustrialTone
}) {
  const toneStyles = toneClass[tone]

  return (
    <article className="relative min-h-38 border border-[#1c2133] bg-[#111318] p-5">
      <div className={cn("absolute left-0 top-0 h-full w-[3px]", toneStyles.bar)} />
      <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#4a5568]">{label}</p>
      <p className={cn("mt-4 font-display text-5xl font-bold leading-none tabular-nums", toneStyles.text)}>
        {value}
      </p>
      <div className={cn("mt-4 inline-flex px-2 py-1 font-mono text-[9px] tracking-[0.08em]", toneStyles.mutedBg, toneStyles.text)}>
        {note}
      </div>
    </article>
  )
}

function PresenceChart({ data }: { data: PresenceWeekData }) {
  const known = data.days.some((day) => day.covered && !day.isFuture && data.totalEmployees > 0)

  return (
    <section className="border border-[#1c2133] bg-[#111318]">
      <div className="flex items-center justify-between gap-3 border-b border-[#1c2133] px-5 py-4">
        <div>
          <h2 className="font-display text-[15px] font-semibold uppercase tracking-[0.06em] text-[#e2e8f0]">
            Présence — semaine en cours
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">Personnes détectées / effectif chargé</p>
        </div>
        <Link href="/reports" className="text-xs font-medium text-[#f97316]">Historique réel</Link>
      </div>
      <div className="px-5 py-4">
        {known ? (
          <div className="grid h-55 grid-cols-7 gap-2 sm:gap-5" aria-label="Présence par jour de la semaine">
            {data.days.slice(0, 7).map((day, index) => {
              const available = day.covered && !day.isFuture && data.totalEmployees > 0
              const value = available ? Math.max(0, Math.min(100, day.value)) : 0
              return (
                <div key={index} className="flex min-w-0 flex-col gap-2 text-center">
                  <span className="text-xs text-[#e2e8f0]">{available ? `${value}%` : "—"}</span>
                  <div className="flex flex-1 items-end border-b border-[#1c2133]">
                    {available && <div className="w-full bg-[#f97316]" style={{ height: `${value}%` }} title={`${day.count} personne(s)`} />}
                  </div>
                  <span className="text-xs text-muted-foreground">{dayLabels[index]}</span>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="py-16 text-center text-sm text-muted-foreground">Données de présence indisponibles ou effectif non renseigné.</p>
        )}
        {data.isPartial && <p className="mt-3 text-xs text-amber-400">Historique partiel. Les jours non couverts ne sont pas estimés.</p>}
      </div>
    </section>
  )
}

function DevicePanel({ devices }: { devices: Device[] }) {
  const online = devices.filter((device) => device.status === "online")
  const offline = devices.filter((device) => device.status === "offline")
  const warning = devices.filter((device) => device.status === "warning")
  const issueList = [...offline, ...warning].slice(0, 2)

  return (
    <aside className="border border-[#1c2133] bg-[#111318]">
      <div className="flex min-h-18 items-center justify-between border-b border-[#1c2133] px-5 py-4">
        <h2 className="font-display text-[15px] font-semibold uppercase tracking-[0.06em] text-[#e2e8f0]">
          Appareils Hikvision
        </h2>
        <Link href="/devices" className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#f97316]">
          Voir tout +
        </Link>
      </div>
      <div className="space-y-5 p-5">
        <div>
          <p className="font-display text-5xl font-bold leading-none text-[#e2e8f0] tabular-nums">
            {online.length}
            <span className="ml-1 font-mono text-[10px] font-normal text-[#4a5568]">/{devices.length || 0} en ligne</span>
          </p>
        </div>

        <div className="space-y-4">
          <div className="flex gap-3">
            <div className="flex size-6 items-center justify-center bg-[#0d2a1a] text-[#22c55e]">
              <Wifi className="size-3" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#e2e8f0]">{online.length} en ligne</p>
              <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.08em] text-[#4a5568]">
                Latence moy. surveillee
              </p>
            </div>
          </div>

          <div className="border-t border-[#1c2133] pt-4">
            <div className="flex gap-3">
              <div className="flex size-6 items-center justify-center bg-[#2a0e0e] text-[#ef4444]">
                <WifiOff className="size-3" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#e2e8f0]">{offline.length + warning.length} a traiter</p>
                <p className="mt-1 truncate font-mono text-[9px] uppercase tracking-[0.08em] text-[#ef4444]">
                  {issueList.length > 0 ? issueList.map((item) => item.name).join(" · ") : "Aucun incident actif"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  )
}

function PriorityStrip({ actions }: { actions: PriorityAction[] }) {
  const activeActions = actions.filter((action) => (action.count ?? 1) > 0).slice(0, 3)

  if (activeActions.length === 0) {
    return null
  }

  return (
    <section className="grid gap-3 md:grid-cols-3">
      {activeActions.map((action) => {
        const tone =
          action.priority === "critical"
            ? toneClass.red
            : action.priority === "warning"
              ? toneClass.amber
              : toneClass.blue

        return (
          <Link
            key={action.id}
            href={action.ctaHref ?? "/alerts"}
            className="group flex min-h-18 items-center gap-3 border border-[#1c2133] bg-[#111318] px-4 py-3 transition hover:border-[#f97316]/60"
          >
            <div className={cn("flex size-8 items-center justify-center", tone.mutedBg, tone.text)}>
              <ShieldAlert className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#e2e8f0]">{action.title}</p>
              <p className="mt-1 truncate font-mono text-[9px] uppercase tracking-[0.08em] text-[#4a5568]">
                {action.count ?? 1} alerte(s) · {action.ctaLabel ?? "Ouvrir"}
              </p>
            </div>
          </Link>
        )
      })}
    </section>
  )
}

function eventTone(event: AccessEvent): IndustrialTone {
  return event.status === "denied" ? "red" : "green"
}

function activityStatusLabel(event: AccessEvent) {
  return event.status === "denied" ? "REFUSE" : "PRESENT"
}

function RecentActivity({ events }: { events: AccessEvent[] }) {
  const rows = events.slice(0, 4)

  return (
    <section className="border border-[#1c2133] bg-[#111318]">
      <div className="flex min-h-14 items-center justify-between border-b border-[#1c2133] px-5 py-4">
        <div className="flex items-center gap-3">
          <h2 className="font-display text-[15px] font-semibold uppercase tracking-[0.06em] text-[#e2e8f0]">
            Activite recente
          </h2>
          <span className="inline-flex items-center gap-2 bg-[#0d2a1a] px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-[#22c55e]">
            <span className="size-1.5 rounded-full bg-[#22c55e]" />
            Live
          </span>
        </div>
        <Link href="/access-logs" className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#f97316]">
          Tout l'historique +
        </Link>
      </div>

      <div>
        {rows.length === 0 ? (
          <div className="flex min-h-42 flex-col items-center justify-center gap-3 px-5 text-center">
            <Activity className="size-8 text-[#4a5568]" />
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#4a5568]">
              Aucun evenement recu aujourd'hui
            </p>
          </div>
        ) : (
          rows.map((event) => {
            const tone = toneClass[eventTone(event)]
            return (
              <Link
                key={event.id}
                href={`/access-logs?person=${encodeURIComponent(event.employeeId)}&status=${event.status}`}
                className="flex min-h-16 items-center gap-4 border-b border-[#1c2133] px-5 py-4 last:border-b-0 transition hover:bg-[#1a1f2e]/60"
              >
                <div className={cn("flex size-8 shrink-0 items-center justify-center font-display text-[11px] font-semibold", tone.mutedBg, tone.text)}>
                  {event.name
                    .split(" ")
                    .map((part) => part[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className={cn("flex size-6 shrink-0 items-center justify-center", tone.mutedBg, tone.text)}>
                  <Activity className="size-3" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-[#e2e8f0]">
                    {event.name} · {event.status === "denied" ? "Acces refuse" : "Pointage d'entree"}
                  </p>
                  <p className="mt-1 truncate font-mono text-[9px] tracking-[0.08em] text-[#4a5568]">
                    {event.deviceName} · {event.timestamp}
                  </p>
                </div>
                <span className={cn("hidden shrink-0 items-center gap-1.5 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.1em] sm:inline-flex", tone.mutedBg, tone.text)}>
                  <span className={cn("size-1.5 rounded-full", tone.bg)} />
                  {activityStatusLabel(event)}
                </span>
              </Link>
            )
          })
        )}
      </div>
    </section>
  )
}

export function DashboardOverview({
  systemStatus,
  kpiData,
  accessEvents,
  devices,
  priorityActions,
  presenceWeek,
  managerName,
}: DashboardOverviewProps) {
  const present = kpiData.presentToday.count
  const expected = kpiData.presentToday.total
  const absent = kpiData.totalAbsences
  const late = kpiData.lateArrivals
  const activeDevices = kpiData.activeDevices.count
  const totalDevices = kpiData.activeDevices.total

  return (
    <main className="min-h-screen bg-[#0b0d13] text-[#e2e8f0]">
      <IndustrialHeader systemStatus={systemStatus} managerName={managerName} />

      <div className="space-y-5 px-4 py-5 md:px-6">
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiBlock
            label="Presents"
            value={systemStatus === "connected" ? present : "—"}
            note={systemStatus === "connected" && expected > 0 ? `${present}/${expected} attendus` : "Source en attente"}
            tone="green"
          />
          <KpiBlock
            label="Absents"
            value={systemStatus === "connected" ? absent : "—"}
            note={systemStatus !== "connected" ? "Source en attente" : "Absences enregistrées"}
            tone="red"
          />
          <KpiBlock
            label="En retard"
            value={systemStatus === "connected" ? late : "—"}
            note={systemStatus !== "connected" ? "Source en attente" : "Retards enregistrés"}
            tone="amber"
          />
          <KpiBlock
            label="Appareils actifs"
            value={systemStatus === "connected" ? activeDevices : "—"}
            note={systemStatus !== "connected" ? "Source en attente" : totalDevices > 0 ? `${activeDevices}/${totalDevices} en ligne` : "Aucun appareil"}
            tone="blue"
          />
        </section>

        <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_12rem] 2xl:grid-cols-[minmax(0,1fr)_16rem]">
          <PresenceChart data={presenceWeek} />
          <DevicePanel devices={devices} />
        </section>

        <PriorityStrip actions={priorityActions} />

        <RecentActivity events={accessEvents} />
      </div>
    </main>
  )
}
