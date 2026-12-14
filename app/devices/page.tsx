"use client"

import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { AppSidebar } from "@/components/dashboard/app-sidebar"
import { Header } from "@/components/dashboard/header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EmptyState } from "@/components/ui/empty-state"
import {
  Search,
  Plus,
  Cpu,
  DoorOpen,
  Fingerprint,
  Radio,
  MoreVertical,
  RefreshCcw,
  Settings,
  Trash2,
  Power,
  Wifi,
  WifiOff,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Activity,
  Zap,
  ExternalLink,
  Loader2,
  Server,
  ShieldCheck,
} from "lucide-react"
import { toast } from "sonner"
import { AddDeviceByIpDialog } from "@/components/devices/add-device-by-ip-dialog"
import { getActiveTenantCode } from "@/lib/api/auth"
import { fetchEmployeeApiToken } from "@/lib/api/employees"

type Device = {
  id: string
  devIndex: string
  coreDeviceId?: number
  name: string
  type: "door_controller" | "reader" | "turnstile" | "fingerprint"
  model: string
  serialNumber: string
  location: string
  ipAddress: string
  macAddress: string
  status: "online" | "offline" | "warning"
  lastSeen: string
  firmware: string
  connectedUsers: number
  todayEvents: number
  tenantCode?: string
}

type GatewayDevice = Record<string, unknown>
type TenantOption = { id: number; code: string; name: string }

const API_BASE_URL = process.env.NEXT_PUBLIC_EMPLOYEE_API_BASE_URL ?? "http://localhost:8000"
const DEFAULT_TENANT_CODE = process.env.NEXT_PUBLIC_TENANT_CODE ?? ""
const RAW_DEVICE_CONFIG_PATH = process.env.NEXT_PUBLIC_DEVICE_CONFIG_PATH ?? "/doc/index.html#/dashboard"
const DEVICE_CONFIG_PATH = RAW_DEVICE_CONFIG_PATH.startsWith("/")
  ? RAW_DEVICE_CONFIG_PATH
  : `/${RAW_DEVICE_CONFIG_PATH}`
const DEVICE_CONFIG_SCHEME =
  (process.env.NEXT_PUBLIC_DEVICE_CONFIG_SCHEME ?? "https").toLowerCase() === "https" ? "https" : "http"

const getConfigHostCandidate = (rawIpAddress: string): string | null => {
  const value = String(rawIpAddress ?? "").trim()
  if (!value || value === "-" || value.toLowerCase() === "n/a") {
    return null
  }
  if (value.includes(":") || value.includes("/")) {
    return null
  }
  return value
}

const normalizeStatus = (value: unknown): Device["status"] => {
  const status = String(value ?? "").toLowerCase()
  if (status === "online") return "online"
  if (status === "offline") return "offline"
  return "warning"
}

const inferDeviceType = (rawModel: string): Device["type"] => {
  const model = rawModel.toLowerCase()
  if (model.includes("finger")) return "fingerprint"
  if (model.includes("turnstile")) return "turnstile"
  if (model.includes("reader")) return "reader"
  return "door_controller"
}

const mapGatewayDevice = (item: GatewayDevice, index: number): Device => {
  const model = String(item.model ?? item.devType ?? item.device_type ?? "")
  const tenantCode = String(item.tenant_code ?? "").trim()
  const status = normalizeStatus(item.status)
  const devIndex = String(item.devIndex ?? item.dev_index ?? item.id ?? `dev-${index}`)

  return {
    id: devIndex,
    devIndex,
    name: String(item.name ?? item.device_name ?? item.devName ?? "Appareil Hikvision"),
    type: inferDeviceType(model),
    model: model || "N/A",
    serialNumber: String(item.serial_number ?? item.sn ?? item.dev_serial ?? "N/A"),
    location: tenantCode ? `Tenant ${tenantCode}` : "Non assigne",
    ipAddress: String(item.ip_address ?? item.ipAddress ?? item.devAddress ?? "-"),
    macAddress: String(item.mac_address ?? item.macAddress ?? "-"),
    status,
    lastSeen: status === "online" ? "Actif" : "A verifier",
    firmware: String(item.version ?? item.firmware ?? "N/A"),
    connectedUsers: 0,
    todayEvents: 0,
    tenantCode: tenantCode || undefined,
  }
}

const getDiagnosticsSnapshot = (device: Device) => ({
  latency: "Non mesurée",
  packetLoss: "Non mesurée",
  uptime: "Non mesuré",
  message: device.status === "online"
    ? "État en ligne confirmé par Hik Device Gateway. Les mesures réseau ne sont pas disponibles."
    : device.status === "offline"
      ? "Le serveur Hik Device Gateway signale le terminal hors ligne."
      : "Connexion ISUP en attente ou état indisponible. Aucune mesure réseau n'est estimée.",
})

const getDeviceIcon = (type: Device["type"]) => {
  switch (type) {
    case "door_controller":
      return DoorOpen
    case "reader":
      return Radio
    case "turnstile":
      return Cpu
    case "fingerprint":
      return Fingerprint
    default:
      return Cpu
  }
}

const getDeviceTypeLabel = (type: Device["type"]) => {
  switch (type) {
    case "door_controller":
      return "Controleur de porte"
    case "reader":
      return "Lecteur de carte"
    case "turnstile":
      return "Tourniquet"
    case "fingerprint":
      return "Lecteur biometrique"
    default:
      return type
  }
}

type DeviceTone = "green" | "red" | "amber" | "blue"

const deviceToneClass: Record<DeviceTone, { text: string; bar: string; bg: string; ring: string }> = {
  green: { text: "text-[#22c55e]", bar: "bg-[#22c55e]", bg: "bg-[#0d2a1a]", ring: "ring-[#22c55e]/40" },
  red: { text: "text-[#ef4444]", bar: "bg-[#ef4444]", bg: "bg-[#2a0e0e]", ring: "ring-[#ef4444]/40" },
  amber: { text: "text-[#f59e0b]", bar: "bg-[#f97316]", bg: "bg-[#2a1e06]", ring: "ring-[#f59e0b]/40" },
  blue: { text: "text-[#60a5fa]", bar: "bg-[#60a5fa]", bg: "bg-[#0d1e2e]", ring: "ring-[#60a5fa]/40" },
}

const statusToTone: Record<Device["status"], DeviceTone> = {
  online: "green",
  warning: "amber",
  offline: "red",
}

const statusLabel: Record<Device["status"], string> = {
  online: "En ligne",
  warning: "Alerte",
  offline: "Hors ligne",
}

function DeviceMetricCard({
  label,
  value,
  note,
  tone,
  icon: Icon,
}: {
  label: string
  value: number | string
  note: string
  tone: DeviceTone
  icon: typeof Cpu
}) {
  const styles = deviceToneClass[tone]
  return (
    <article className="relative min-h-18 border border-[#1c2133] bg-[#111318] p-2.5">
      <div className={`absolute left-0 top-0 h-full w-[3px] ${styles.bar}`} />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-[#4a5568]">{label}</p>
          <p className={`mt-1 font-display text-2xl font-bold leading-none tabular-nums ${styles.text}`}>
            {value}
          </p>
        </div>
        <div className={`flex size-6 items-center justify-center ${styles.bg} ${styles.text}`}>
          <Icon className="size-3" />
        </div>
      </div>
      <div className={`mt-2 inline-flex px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.08em] ${styles.bg} ${styles.text}`}>
        {note}
      </div>
    </article>
  )
}

function DeviceStatPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-[#1c2133] bg-[#0b0d13] px-2 py-1.5 text-center">
      <div className="font-display text-sm font-semibold leading-none tabular-nums text-[#e2e8f0]">
        {value}
      </div>
      <div className="mt-1 font-mono text-[8px] uppercase tracking-[0.14em] text-[#4a5568]">
        {label}
      </div>
    </div>
  )
}

export default function DevicesPage() {
  const searchParams = useSearchParams()
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState("all")
  const [tenantFilter, setTenantFilter] = useState("all")
  const [linkFilter, setLinkFilter] = useState("all")
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [detailsTab, setDetailsTab] = useState("info")
  const [addDeviceOpen, setAddDeviceOpen] = useState(false)
  const [devices, setDevices] = useState<Device[]>([])
  const [isLoadingDevices, setIsLoadingDevices] = useState(false)
  const [devicesError, setDevicesError] = useState<string | null>(null)
  const [tenantCode, setTenantCode] = useState(() => getActiveTenantCode(DEFAULT_TENANT_CODE))
  const [tenants, setTenants] = useState<TenantOption[]>([])
  const [isLoadingTenants, setIsLoadingTenants] = useState(false)
  const [serialNumber, setSerialNumber] = useState("")
  const [ehomeKey, setEhomeKey] = useState("")
  const [devicePassword, setDevicePassword] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitMessage, setSubmitMessage] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [deletingDeviceId, setDeletingDeviceId] = useState<string | null>(null)
  const [restartingDeviceId, setRestartingDeviceId] = useState<string | null>(null)
  const [editingDevice, setEditingDevice] = useState<Device | null>(null)
  const [editDeviceOpen, setEditDeviceOpen] = useState(false)
  const [editName, setEditName] = useState("")
  const [isUpdatingDevice, setIsUpdatingDevice] = useState(false)
  const [updateError, setUpdateError] = useState<string | null>(null)
  const [configuringDeviceId, setConfiguringDeviceId] = useState<string | null>(null)
  const [syncingDeviceId, setSyncingDeviceId] = useState<string | null>(null)
  const [diagnosingDeviceId, setDiagnosingDeviceId] = useState<string | null>(null)
  const [verifyingDeviceId, setVerifyingDeviceId] = useState<string | null>(null)
  const [pendingDeleteDevice, setPendingDeleteDevice] = useState<Device | null>(null)
  const [pendingRestartDevice, setPendingRestartDevice] = useState<Device | null>(null)
  const [addByIpOpen, setAddByIpOpen] = useState(false)

  const getAccessToken = async (_normalizedBaseUrl: string) => {
    const tokenData = await fetchEmployeeApiToken()
    if (!tokenData?.access) {
      throw new Error("Session invalide. Merci de vous reconnecter.")
    }
    return String(tokenData.access)
  }

  const refreshDevices = async (targetTenantCode = tenantCode): Promise<Device[]> => {
    setIsLoadingDevices(true)
    setDevicesError(null)

    try {
      const normalizedBaseUrl = API_BASE_URL.replace(/\/$/, "")
      const accessToken = await getAccessToken(normalizedBaseUrl)

      const normalizedTenantCode = targetTenantCode.trim()
      if (!normalizedTenantCode) {
        setDevices([])
        setDevicesError("Sélectionne une entreprise avant de synchroniser les équipements.")
        return []
      }

      await fetch(`${normalizedBaseUrl}/api/hikgateway/sync-devices/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ tenant_code: normalizedTenantCode, dispatch_core_devices: true }),
      }).catch(() => null)

      const query = `?tenant=${encodeURIComponent(normalizedTenantCode)}&normalized=1&max_result=200`

      const response = await fetch(`${normalizedBaseUrl}/api/hikgateway/devices/${query}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })

      if (!response.ok) {
        throw new Error(`Echec lecture devices (${response.status})`)
      }

      const data = await response.json()
      if (data?.gateway_state === "unavailable" || (Array.isArray(data?.errors) && data.errors.length > 0)) {
        setDevicesError("Hik Device Gateway inaccessible ou non configurée. Les appareils enregistrés restent visibles, mais leur connexion n'est pas confirmée.")
      }
      const results = Array.isArray(data?.results) ? data.results : []
      const mappedDevices = results.map((item: GatewayDevice, index: number) => mapGatewayDevice(item, index))

      const coreDevicesResponse = await fetch(`${normalizedBaseUrl}/api/devices/`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })

      const coreByDevIndex = new Map<string, { id: number; name: string; serialNumber: string }>()
      const coreBySerial = new Map<string, { id: number; name: string; serialNumber: string }>()
      if (coreDevicesResponse.ok) {
        const corePayload = await coreDevicesResponse.json()
        const coreRows = Array.isArray(corePayload)
          ? corePayload
          : Array.isArray(corePayload?.results)
            ? corePayload.results
            : []

        for (const row of coreRows as Array<Record<string, unknown>>) {
          const rowId = Number(row.id)
          const rowDevIndex = String(row.dev_index ?? "").trim()
          const rowName = String(row.name ?? "").trim()
          const rowSerialNumber = String(row.serial_number ?? "").trim()
          if (!Number.isFinite(rowId)) {
            continue
          }
          const normalized = {
            id: rowId,
            name: rowName,
            serialNumber: rowSerialNumber,
          }
          if (rowDevIndex) {
            coreByDevIndex.set(rowDevIndex, normalized)
          }
          if (rowSerialNumber) {
            coreBySerial.set(rowSerialNumber, normalized)
          }
        }
      }

      const normalizedDevices = mappedDevices.map((device: Device) => ({
          ...device,
          coreDeviceId:
            coreByDevIndex.get(device.devIndex)?.id ?? coreBySerial.get(device.serialNumber)?.id,
          name:
            coreByDevIndex.get(device.devIndex)?.name ||
            coreBySerial.get(device.serialNumber)?.name ||
            device.name,
        }))

      setDevices(normalizedDevices)
      return normalizedDevices
    } catch (error) {
      setDevicesError(error instanceof Error ? error.message : "Impossible de charger les appareils.")
      setDevices([])
      return []
    } finally {
      setIsLoadingDevices(false)
    }
  }

  const loadTenants = async (): Promise<string> => {
    setIsLoadingTenants(true)
    try {
      const normalizedBaseUrl = API_BASE_URL.replace(/\/$/, "")
      const accessToken = await getAccessToken(normalizedBaseUrl)
      const response = await fetch(`${normalizedBaseUrl}/api/tenants/`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })

      if (!response.ok) {
        throw new Error(`Echec lecture tenants (${response.status})`)
      }

      const data = await response.json()
      const rows = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : []
      const parsed = rows
        .map((item: Record<string, unknown>) => ({
          id: Number(item.id),
          code: String(item.code ?? "").trim(),
          name: String(item.name ?? "").trim(),
        }))
        .filter((item: TenantOption) => Number.isFinite(item.id) && item.code)

      setTenants(parsed)
      const preferredTenantCode = getActiveTenantCode(DEFAULT_TENANT_CODE)
      const selectedTenantCode =
        parsed.find((tenant: TenantOption) => tenant.code.toLowerCase() === preferredTenantCode.toLowerCase())?.code ??
        parsed[0]?.code ??
        ""
      if (selectedTenantCode && selectedTenantCode !== tenantCode) {
        setTenantCode(selectedTenantCode)
      }
      return selectedTenantCode
    } catch {
      setTenants([])
      return tenantCode
    } finally {
      setIsLoadingTenants(false)
    }
  }

  useEffect(() => {
    void (async () => {
      const selectedTenantCode = await loadTenants()
      await refreshDevices(selectedTenantCode)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (addDeviceOpen && tenants.length === 0) {
      void loadTenants()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addDeviceOpen])

  useEffect(() => {
    const initialSearch = searchParams.get("search")
    const initialStatus = searchParams.get("status")
    const initialType = searchParams.get("type")
    const initialTenant = searchParams.get("tenant")
    const initialLink = searchParams.get("link")
    const initialAction = searchParams.get("action")

    if (initialSearch !== null) {
      setSearchQuery(initialSearch)
    }

    if (initialStatus && ["all", "attention", "online", "warning", "offline"].includes(initialStatus)) {
      setStatusFilter(initialStatus)
    }

    if (initialType && ["all", "door_controller", "reader", "turnstile", "fingerprint"].includes(initialType)) {
      setTypeFilter(initialType)
    }

    if (initialTenant) {
      setTenantFilter(initialTenant)
    }

    if (initialLink && ["all", "linked", "unlinked"].includes(initialLink)) {
      setLinkFilter(initialLink)
    }

    if (initialAction === "new-device") {
      setAddDeviceOpen(true)
    }
  }, [searchParams])

  useEffect(() => {
    const initialDevice = searchParams.get("device")
    if (!initialDevice || devices.length === 0) return

    const normalizedTarget = initialDevice.trim().toLowerCase()
    const matchedDevice =
      devices.find((device) => device.id.trim().toLowerCase() === normalizedTarget) ??
      devices.find((device) => device.devIndex.trim().toLowerCase() === normalizedTarget) ??
      devices.find((device) => device.name.trim().toLowerCase() === normalizedTarget)

    if (!matchedDevice) return

    setSelectedDevice(matchedDevice)
    setDetailsTab("info")
    setDetailsOpen(true)
  }, [devices, searchParams])

  // Calculate stats
  const onlineDevices = devices.filter((d) => d.status === "online").length
  const warningDevices = devices.filter((d) => d.status === "warning").length
  const offlineDevices = devices.filter((d) => d.status === "offline").length
  const tenantOptions = useMemo(
    () =>
      Array.from(new Set(devices.map((device) => device.tenantCode).filter(Boolean) as string[])).sort((a, b) =>
        a.localeCompare(b),
      ),
    [devices],
  )

  // Filter devices
  const filteredDevices = devices.filter((device) => {
    const matchesSearch =
      device.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      device.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      device.ipAddress.includes(searchQuery)

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "attention" && device.status !== "online") ||
      device.status === statusFilter
    const matchesType = typeFilter === "all" || device.type === typeFilter
    const matchesTenant = tenantFilter === "all" || device.tenantCode === tenantFilter
    const matchesLink =
      linkFilter === "all" ||
      (linkFilter === "linked" && Boolean(device.coreDeviceId)) ||
      (linkFilter === "unlinked" && !device.coreDeviceId)

    return matchesSearch && matchesStatus && matchesType && matchesTenant && matchesLink
  })

  const handleDeviceClick = (device: Device) => {
    setSelectedDevice(device)
    setDetailsTab("info")
    setDetailsOpen(true)
  }

  const resetFilters = () => {
    setSearchQuery("")
    setStatusFilter("all")
    setTypeFilter("all")
    setTenantFilter("all")
    setLinkFilter("all")
  }

  const handleCreateDevice = async () => {
    setIsSubmitting(true)
    setSubmitError(null)
    setSubmitMessage(null)

    try {
      if (!tenantCode.trim()) {
        throw new Error("Le champ tenant_code est obligatoire.")
      }
      if (!serialNumber.trim()) {
        throw new Error("Le champ serial_number/sn est obligatoire.")
      }
      if (!ehomeKey.trim()) {
        throw new Error("Le champ ehome_key est obligatoire.")
      }
      if (!devicePassword.trim()) {
        throw new Error("Le champ device_password est obligatoire.")
      }

      const normalizedBaseUrl = API_BASE_URL.replace(/\/$/, "")
      const accessToken = await getAccessToken(normalizedBaseUrl)

      const createResponse = await fetch(`${normalizedBaseUrl}/api/devices/onboard/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          tenant_code: tenantCode.trim(),
          sn: serialNumber.trim(),
          ehome_key: ehomeKey.trim(),
          dev_name: `Device ${serialNumber.trim()}`,
          dev_type: "AccessControl",
          device_username: "admin",
          device_password: devicePassword.trim(),
        }),
      })

      const responseData = await createResponse.json().catch(() => ({}))

      if (![200, 201, 409].includes(createResponse.status)) {
        throw new Error(
          responseData?.detail || responseData?.message || `Echec onboarding device (${createResponse.status})`,
        )
      }

      if (createResponse.status === 201) {
        setSubmitMessage("Appareil enregistré via ISUP 5.0. Vérifie sa connexion effective au serveur TPP.")
        setEhomeKey("")
        setDevicePassword("")
        toast.success("Appareil enregistré — connexion à confirmer")
      } else if (createResponse.status === 200) {
        setSubmitMessage("Appareil deja onboarde sur ce tenant (200).")
        toast.info("Appareil déjà enregistré sur ce tenant")
      } else {
        throw new Error(responseData?.detail || "Appareil déjà enregistré sur la passerelle. Une validation administrative est nécessaire.")
      }
      await refreshDevices()
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Erreur inattendue")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteDevice = (device: Device) => {
    setPendingDeleteDevice(device)
  }

  const handleDiscoverDevice = async (
    ip: string,
    port: number,
    protocol: string,
    password: string,
  ) => {
    const normalizedBaseUrl = API_BASE_URL.replace(/\/$/, "")
    const accessToken = await getAccessToken(normalizedBaseUrl)
    const response = await fetch(`${normalizedBaseUrl}/api/hikgateway/discover-device/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ ip_address: ip, port, protocol, device_password: password }),
    })
    if (!response.ok) {
      throw new Error(`Découverte échouée (${response.status})`)
    }
    const data = await response.json()
    return {
      model: String(data.model ?? data.devType ?? "Appareil Hikvision"),
      serialNumber: String(data.serial_number ?? data.sn ?? ""),
      firmwareVersion: String(data.firmware ?? data.version ?? "N/A"),
      deviceType: String(data.device_type ?? "door_controller"),
      macAddress: String(data.mac_address ?? "-"),
    }
  }

  const handleRegisterDeviceByIp = async (payload: {
    ipAddress: string
    port: number
    serialNumber: string
    name: string
    deviceType: string
    tenantCode: string
    ehomeKey: string
    devicePassword: string
  }) => {
    const normalizedBaseUrl = API_BASE_URL.replace(/\/$/, "")
    const accessToken = await getAccessToken(normalizedBaseUrl)
    const response = await fetch(`${normalizedBaseUrl}/api/devices/onboard/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        tenant_code: payload.tenantCode,
        sn: payload.serialNumber,
        ehome_key: payload.ehomeKey,
        dev_name: payload.name,
        dev_type: payload.deviceType,
        device_username: "admin",
        device_password: payload.devicePassword,
        ip_address: payload.ipAddress,
        port: payload.port,
      }),
    })
    if (![200, 201].includes(response.status)) {
      const err = await response.json().catch(() => ({}))
      throw new Error(err?.detail ?? err?.message ?? `Erreur enregistrement (${response.status})`)
    }
    await refreshDevices()
  }

  const confirmDeleteDevice = async () => {
    const device = pendingDeleteDevice
    if (!device) return

    if (!device.coreDeviceId) {
      setDevicesError("Impossible de supprimer: id local introuvable. Lance une synchronisation puis reessaie.")
      setPendingDeleteDevice(null)
      return
    }

    setDeletingDeviceId(device.id)
    setDevicesError(null)

    try {
      const normalizedBaseUrl = API_BASE_URL.replace(/\/$/, "")
      const accessToken = await getAccessToken(normalizedBaseUrl)
      const response = await fetch(`${normalizedBaseUrl}/api/devices/${device.coreDeviceId}/?gateway=1`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })

      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({}))
        throw new Error(
          String(
            errorPayload?.detail ??
              errorPayload?.message ??
              `Echec suppression device (${response.status})`,
          ),
        )
      }

      setDevices((previous) => previous.filter((item) => item.id !== device.id))
      if (selectedDevice?.id === device.id) {
        setDetailsOpen(false)
        setSelectedDevice(null)
      }
      setPendingDeleteDevice(null)
      toast.success(`Appareil "${device.name}" supprimé`)
    } catch (error) {
      setDevicesError(error instanceof Error ? error.message : "Erreur suppression appareil")
      toast.error("Erreur lors de la suppression de l'appareil")
    } finally {
      setDeletingDeviceId(null)
    }
  }

  const handleRestartDevice = (device: Device) => {
    setPendingRestartDevice(device)
  }

  const confirmRestartDevice = async () => {
    const device = pendingRestartDevice
    if (!device) return

    if (!device.coreDeviceId) {
      setDevicesError("Impossible de redemarrer: id local introuvable. Lance une synchronisation puis reessaie.")
      setPendingRestartDevice(null)
      return
    }

    setRestartingDeviceId(device.id)
    setDevicesError(null)

    try {
      const normalizedBaseUrl = API_BASE_URL.replace(/\/$/, "")
      const accessToken = await getAccessToken(normalizedBaseUrl)
      const response = await fetch(`${normalizedBaseUrl}/api/devices/${device.coreDeviceId}/reboot/`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })

      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(
          String(payload?.detail ?? payload?.message ?? `Echec redemarrage device (${response.status})`),
        )
      }
      setPendingRestartDevice(null)
      toast.success(`Redémarrage de "${device.name}" lancé`)
    } catch (error) {
      setDevicesError(error instanceof Error ? error.message : "Erreur redemarrage appareil")
      toast.error("Erreur lors du redémarrage de l'appareil")
    } finally {
      setRestartingDeviceId(null)
    }
  }

  const openEditDevice = (device: Device) => {
    setEditingDevice(device)
    setEditName(device.name)
    setUpdateError(null)
    setEditDeviceOpen(true)
  }

  const handleSyncDevice = async (device: Device) => {
    setSyncingDeviceId(device.id)
    try {
      const refreshed = await refreshDevices()
      const stillPresent = refreshed.some((item) => item.id === device.id)
      if (!stillPresent) {
        toast.warning(`L'appareil "${device.name}" n'a pas ete retrouve apres synchronisation.`)
      } else {
        toast.success(`Synchronisation de "${device.name}" terminee`)
      }
    } finally {
      setSyncingDeviceId(null)
    }
  }

  const handleVerifyDevice = async (device: Device) => {
    setVerifyingDeviceId(device.id)
    try {
      const refreshed = await refreshDevices()
      const latest = refreshed.find((item) => item.id === device.id)
      if (!latest) {
        toast.warning("Verification terminee, appareil non retrouve dans le flux gateway.")
        return
      }
      const label =
        latest.status === "online" ? "en ligne" : latest.status === "warning" ? "en alerte" : "hors ligne"
      toast.info(`Verification terminee: ${latest.name} est ${label}.`)
      if (selectedDevice?.id === latest.id) {
        setSelectedDevice(latest)
      }
    } finally {
      setVerifyingDeviceId(null)
    }
  }

  const handleRunDiagnostics = async (device: Device) => {
    setDiagnosingDeviceId(device.id)
    try {
      const snapshot = getDiagnosticsSnapshot(device)
      if (device.status === "offline") {
        toast.error(`Diagnostic ${device.name}: ${snapshot.message}`)
      } else if (device.status === "warning") {
        toast.warning(`Diagnostic ${device.name}: ${snapshot.message}`)
      } else {
        toast.success(`Diagnostic ${device.name}: ${snapshot.message}`)
      }
      if (selectedDevice?.id === device.id) {
        setDetailsTab("network")
      }
    } finally {
      setDiagnosingDeviceId(null)
    }
  }

  const handleUpdateDevice = async () => {
    if (!editingDevice) {
      return
    }
    if (!editingDevice.coreDeviceId) {
      setUpdateError("Impossible de modifier: id local introuvable. Lance une synchronisation puis reessaie.")
      return
    }
    if (!editName.trim()) {
      setUpdateError("Le nom est obligatoire.")
      return
    }

    setIsUpdatingDevice(true)
    setUpdateError(null)

    try {
      const normalizedBaseUrl = API_BASE_URL.replace(/\/$/, "")
      const accessToken = await getAccessToken(normalizedBaseUrl)
      const response = await fetch(`${normalizedBaseUrl}/api/devices/${editingDevice.coreDeviceId}/`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          name: editName.trim(),
        }),
      })

      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(
          String(payload?.detail ?? payload?.message ?? `Echec modification device (${response.status})`),
        )
      }

      setDevices((previous) =>
        previous.map((item) =>
          item.id === editingDevice.id
            ? {
                ...item,
                name: String(payload?.name ?? editName.trim()),
              }
            : item,
        ),
      )
      setSelectedDevice((previous) =>
        previous && previous.id === editingDevice.id
          ? { ...previous, name: String(payload?.name ?? editName.trim()) }
          : previous,
      )
      setEditDeviceOpen(false)
      setEditingDevice(null)
      toast.success("Appareil modifié avec succès")
    } catch (error) {
      setUpdateError(error instanceof Error ? error.message : "Erreur modification appareil")
      toast.error("Erreur lors de la modification de l'appareil")
    } finally {
      setIsUpdatingDevice(false)
    }
  }

  const handleOpenDeviceConfiguration = async (device: Device) => {
    if (!device.coreDeviceId) {
      setDevicesError("Impossible d'ouvrir la configuration: id local introuvable. Lance une synchronisation puis reessaie.")
      return
    }

    setConfiguringDeviceId(device.id)
    setDevicesError(null)

    let popup: Window | null = null
    try {
      popup = window.open("", "_blank", "noopener,noreferrer")

      const normalizedBaseUrl = API_BASE_URL.replace(/\/$/, "")
      const accessToken = await getAccessToken(normalizedBaseUrl)
      const query = new URLSearchParams({
        scheme: DEVICE_CONFIG_SCHEME,
        path: DEVICE_CONFIG_PATH,
      })
      let hostCandidate = getConfigHostCandidate(device.ipAddress)
      if (hostCandidate) {
        query.set("host", hostCandidate)
      } else {
        query.set("allow_gateway_fallback", "1")
        toast.info("IP du terminal non disponible, tentative via Gateway ISAPI.")
      }

      const response = await fetch(
        `${normalizedBaseUrl}/api/devices/${device.coreDeviceId}/config-page/?${query.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      )

      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(
          String(payload?.detail ?? payload?.message ?? `Echec ouverture config device (${response.status})`),
        )
      }

      const configurationUrl = String(payload?.configuration_url ?? "").trim()
      if (!configurationUrl) {
        throw new Error("URL de configuration introuvable pour cet appareil.")
      }

      if (popup && !popup.closed) {
        popup.location.replace(configurationUrl)
        popup.focus()
      } else {
        window.open(configurationUrl, "_blank", "noopener,noreferrer")
      }
    } catch (error) {
      if (popup && !popup.closed) {
        popup.close()
      }
      setDevicesError(error instanceof Error ? error.message : "Erreur ouverture configuration appareil")
    } finally {
      setConfiguringDeviceId(null)
    }
  }

  return (
    <div className="legacy-theme app-shell bg-[#0b0d13] text-[#e2e8f0]">
      <AppSidebar />

      <div className="app-shell-content">
        <Header
          systemStatus={isLoadingDevices ? "syncing" : devices.length > 0 ? "connected" : "disconnected"}
          hideRouteInfo
        />

        <main className="mx-auto w-full max-w-430 space-y-3 px-3 py-3 md:px-4 2xl:max-w-none">
          {/* ── Hero ── */}
          <section className="border border-[#1c2133] bg-[#111318]">
            <div className="flex flex-col gap-3 border-b border-[#1c2133] px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#4a5568]">
                  Infrastructure Hikvision
                </p>
                <h1 className="mt-1 font-display text-[22px] font-bold uppercase leading-none tracking-[0.08em] text-[#e2e8f0]">
                  Appareils
                </h1>
                <p className="mt-1 max-w-2xl text-xs text-[#7a8599]">
                  Inventaire, sante et actions de maintenance sur les controleurs et lecteurs du parc.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599] hover:border-[#60a5fa]/60 hover:bg-[#1a1f2e] hover:text-[#60a5fa]"
                  onClick={() => void refreshDevices()}
                  disabled={isLoadingDevices}
                >
                  {isLoadingDevices ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCcw className="mr-2 h-4 w-4" />
                  )}
                  Synchroniser
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599] hover:border-[#22c55e]/60 hover:bg-[#1a1f2e] hover:text-[#22c55e]"
                  disabled
                  title="La découverte IP directe n’est pas disponible en mode cloud TPP."
                >
                  <Wifi className="mr-2 h-4 w-4" />
                  IP directe (indisponible)
                </Button>
                <Button
                  size="sm"
                  className="h-8 rounded-none border border-[#f97316] bg-[#f97316] font-display text-[12px] font-bold uppercase tracking-[0.12em] text-[#0b0d13] shadow-none hover:bg-[#fb923c]"
                  onClick={() => setAddDeviceOpen(true)}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Ajouter
                </Button>
              </div>
            </div>

            <div className="grid gap-2 p-3 sm:grid-cols-2 xl:grid-cols-4">
              <DeviceMetricCard
                label="En ligne"
                value={onlineDevices}
                note={`sur ${devices.length} appareils`}
                tone="green"
                icon={Wifi}
              />
              <DeviceMetricCard
                label="Alertes"
                value={warningDevices}
                note="A surveiller"
                tone="amber"
                icon={AlertTriangle}
              />
              <DeviceMetricCard
                label="Hors ligne"
                value={offlineDevices}
                note="Deconnectes"
                tone="red"
                icon={WifiOff}
              />
              <DeviceMetricCard
                label="Total parc"
                value={devices.length}
                note={tenantOptions.length > 0 ? `${tenantOptions.length} tenant(s)` : "Inventaire"}
                tone="blue"
                icon={Server}
              />
            </div>
          </section>

          {devicesError && (
            <div role="alert" className="border border-[#ef4444]/40 bg-[#2a0e0e]/40 px-4 py-3">
              <div className="flex items-start gap-3">
                <div className="flex size-8 shrink-0 items-center justify-center bg-[#2a0e0e] text-[#ef4444]">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#ef4444]/70">Erreur</p>
                  <p className="mt-1 text-sm text-[#ef4444]">{devicesError}</p>
                </div>
              </div>
            </div>
          )}

          {/* ── Filters ── */}
          <section className="border border-[#1c2133] bg-[#111318]">
            <div className="flex flex-col gap-3 border-b border-[#1c2133] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#4a5568]">Filtres</p>
                <h2 className="mt-1 font-display text-[15px] font-semibold uppercase leading-none tracking-[0.06em] text-[#e2e8f0]">
                  Recherche &amp; affinage
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="border border-[#1c2133] bg-[#0b0d13] px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599] tabular-nums">
                  {filteredDevices.length} resultat{filteredDevices.length !== 1 ? "s" : ""}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599] hover:border-[#ef4444]/60 hover:text-[#ef4444]"
                  onClick={resetFilters}
                >
                  Reinitialiser
                </Button>
              </div>
            </div>

            <div className="space-y-2 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4a5568]" />
                <Input
                  placeholder="Nom, localisation ou IP..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] pl-10 text-sm text-[#e2e8f0] placeholder:text-[#4a5568] focus-visible:ring-[#f97316]/35"
                />
              </div>

              <div className="flex items-center gap-1 border border-[#1c2133] bg-[#0b0d13] p-1">
                {(["all", "online", "warning", "offline", "attention"] as const).map((option) => {
                  const labels = {
                    all: "Tous",
                    online: "En ligne",
                    warning: "Alerte",
                    offline: "Hors ligne",
                    attention: "A surveiller",
                  } as const
                  const isSelected = statusFilter === option
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setStatusFilter(option)}
                      className={`px-3 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] transition-colors ${
                        isSelected
                          ? "bg-[#f97316] text-[#0b0d13]"
                          : "text-[#4a5568] hover:text-[#e2e8f0]"
                      }`}
                    >
                      {labels[option]}
                    </button>
                  )
                })}
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[11px] uppercase tracking-[0.08em] text-[#e2e8f0]">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les types</SelectItem>
                    <SelectItem value="door_controller">Controleur de porte</SelectItem>
                    <SelectItem value="reader">Lecteur de carte</SelectItem>
                    <SelectItem value="turnstile">Tourniquet</SelectItem>
                    <SelectItem value="fingerprint">Lecteur biometrique</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={tenantFilter} onValueChange={setTenantFilter}>
                  <SelectTrigger className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[11px] uppercase tracking-[0.08em] text-[#e2e8f0]">
                    <SelectValue placeholder="Tenant" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les tenants</SelectItem>
                    {tenantOptions.map((tenant) => (
                      <SelectItem key={tenant} value={tenant}>
                        {tenant}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={linkFilter} onValueChange={setLinkFilter}>
                  <SelectTrigger className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[11px] uppercase tracking-[0.08em] text-[#e2e8f0]">
                    <SelectValue placeholder="Connectivite" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes les liaisons</SelectItem>
                    <SelectItem value="linked">Lie au coeur</SelectItem>
                    <SelectItem value="unlinked">Non lie</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>

          {/* ── Loading skeleton ── */}
          {isLoadingDevices && devices.length === 0 && (
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="border border-[#1c2133] bg-[#111318] p-4">
                  <div className="flex items-center gap-3">
                    <div className="size-10 bg-[#1c2133]" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-3/5 bg-[#1c2133]" />
                      <div className="h-2 w-2/5 bg-[#1c2133]" />
                    </div>
                  </div>
                  <div className="mt-3 h-5 w-20 bg-[#1c2133]" />
                  <div className="mt-3 grid grid-cols-3 gap-1">
                    {Array.from({ length: 3 }).map((_, j) => (
                      <div key={j} className="h-10 bg-[#1c2133]" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── Devices grid ── */}
          {filteredDevices.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {filteredDevices.map((device) => {
                const Icon = getDeviceIcon(device.type)
                const tone = statusToTone[device.status]
                const styles = deviceToneClass[tone]
                return (
                  <article
                    key={device.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleDeviceClick(device)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault()
                        handleDeviceClick(device)
                      }
                    }}
                    className="group relative cursor-pointer border border-[#1c2133] bg-[#111318] p-3 transition hover:border-[#f97316]/50 hover:bg-[#1a1f2e]/40"
                  >
                    <div className={`absolute left-0 top-0 h-full w-[3px] ${styles.bar}`} />

                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className={`flex size-10 shrink-0 items-center justify-center ${styles.bg} ${styles.text}`}>
                          <Icon className="size-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate font-display text-sm font-bold uppercase tracking-[0.06em] text-[#e2e8f0]">
                            {device.name}
                          </h3>
                          <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#4a5568]">
                            {getDeviceTypeLabel(device.type)}
                          </p>
                        </div>
                      </div>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Actions"
                            className="h-7 w-7 shrink-0 rounded-none border border-[#1c2133] bg-[#1a1f2e] text-[#7a8599] opacity-0 transition hover:border-[var(--brand-accent)]/60 hover:text-[var(--brand-accent)] group-hover:opacity-100"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={(event) => {
                              event.stopPropagation()
                              openEditDevice(device)
                            }}
                          >
                            <Settings className="mr-2 h-4 w-4" />
                            Modifier
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={restartingDeviceId === device.id}
                            onClick={(event) => {
                              event.stopPropagation()
                              handleRestartDevice(device)
                            }}
                          >
                            <RefreshCcw className="mr-2 h-4 w-4" />
                            {restartingDeviceId === device.id ? "Redemarrage..." : "Redemarrer"}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={verifyingDeviceId === device.id}
                            onClick={(event) => {
                              event.stopPropagation()
                              void handleVerifyDevice(device)
                            }}
                          >
                            <Power className="mr-2 h-4 w-4" />
                            {verifyingDeviceId === device.id ? "Verification..." : "Verifier"}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={diagnosingDeviceId === device.id}
                            onClick={(event) => {
                              event.stopPropagation()
                              void handleRunDiagnostics(device)
                            }}
                          >
                            <Activity className="mr-2 h-4 w-4" />
                            {diagnosingDeviceId === device.id ? "Diagnostic..." : "Diagnostiquer"}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            disabled={deletingDeviceId === device.id}
                            onClick={(event) => {
                              event.stopPropagation()
                              handleDeleteDevice(device)
                            }}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            {deletingDeviceId === device.id ? "Suppression..." : "Supprimer"}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <span className={`inline-flex items-center gap-1.5 border ${styles.bg} px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] ${styles.text} border-[#1c2133]`}>
                        <span
                          className={`size-1.5 rounded-full ${
                            device.status === "online"
                              ? "bg-[#22c55e]"
                              : device.status === "warning"
                                ? "bg-[#f59e0b] animate-pulse"
                                : "bg-[#ef4444]"
                          }`}
                        />
                        {statusLabel[device.status]}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#4a5568]">
                        {device.lastSeen}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center gap-2 font-mono text-[10px] text-[#7a8599]">
                        <MapPin className="size-3 shrink-0 text-[#4a5568]" />
                        <span className="truncate uppercase tracking-[0.06em]">{device.location}</span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[10px] text-[#7a8599]">
                        <Cpu className="size-3 shrink-0 text-[#4a5568]" />
                        <span className="tabular-nums">{device.ipAddress}</span>
                        {device.coreDeviceId ? (
                          <span className="ml-auto border border-[#1c2133] bg-[#0d1e2e] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#60a5fa]">
                            Lie
                          </span>
                        ) : (
                          <span className="ml-auto border border-[#1c2133] bg-[#2a1e06] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#f59e0b]">
                            Non lie
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-1.5">
                      <DeviceStatPill label="Events" value={String(device.todayEvents)} />
                      <DeviceStatPill label="Users" value={String(device.connectedUsers)} />
                      <DeviceStatPill label="Firmware" value={device.firmware} />
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          {!isLoadingDevices && filteredDevices.length === 0 && (
            <div className="flex flex-col items-center border border-dashed border-[#1c2133] bg-[#111318] px-4 py-12 text-center">
              <div className="mb-3 flex size-12 items-center justify-center bg-[#1a1f2e] text-[#7a8599]">
                <Cpu className="size-6" />
              </div>
              <p className="font-display text-sm font-semibold uppercase tracking-[0.06em] text-[#e2e8f0]">
                {devices.length === 0 ? "Aucun appareil connecte" : "Aucun appareil ne correspond aux filtres"}
              </p>
              <p className="mt-1 max-w-sm font-mono text-[10px] uppercase tracking-[0.12em] text-[#4a5568]">
                {devices.length === 0
                  ? "Ajoutez votre premier lecteur Hikvision pour commencer."
                  : "Elargissez la recherche ou reinitialisez les filtres."}
              </p>
              <Button
                size="sm"
                className="mt-3 h-8 rounded-none border border-[#f97316] bg-[#f97316] font-display text-[12px] font-bold uppercase tracking-[0.12em] text-[#0b0d13] hover:bg-[#fb923c]"
                onClick={() => setAddDeviceOpen(true)}
              >
                <Plus className="mr-2 h-4 w-4" />
                Ajouter un appareil
              </Button>
            </div>
          )}

          {/* ── Add device dialog ── */}
          <Dialog open={addDeviceOpen} onOpenChange={setAddDeviceOpen}>
            <DialogContent className="max-w-xl rounded-none border border-[#1c2133] bg-[#111318] text-[#e2e8f0]">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2.5 font-display text-base font-bold uppercase tracking-[0.06em] text-[#e2e8f0]">
                  <div className="flex size-9 items-center justify-center bg-[#2a1408] text-[#f97316]">
                    <Plus className="h-4 w-4" />
                  </div>
                  Ajouter un appareil
                </DialogTitle>
                <DialogDescription className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599]">
                  Connexion via Hik Device Gateway (TPP) : configure le terminal en ISUP 5.0 avec l’adresse et le port fournis par ton administrateur. Renseigne ici le même identifiant EhomeID et la même clé d’enregistrement.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="tenant-code" className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599]">
                    Tenant
                  </Label>
                  {tenants.length > 0 ? (
                    <Select value={tenantCode} onValueChange={setTenantCode}>
                      <SelectTrigger id="tenant-code" className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] text-[#e2e8f0]">
                        <SelectValue placeholder={isLoadingTenants ? "Chargement..." : "Selectionner un tenant"} />
                      </SelectTrigger>
                      <SelectContent>
                        {tenants.map((tenant) => (
                          <SelectItem key={tenant.id} value={tenant.code}>
                            {tenant.name || tenant.code} ({tenant.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      id="tenant-code"
                      value={tenantCode}
                      onChange={(e) => setTenantCode(e.target.value)}
                      placeholder={isLoadingTenants ? "Chargement..." : "TENANT-A"}
                      className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] text-[#e2e8f0] placeholder:text-[#4a5568]"
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="serial-number" className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599]">
                    Identifiant ISUP / EhomeID
                  </Label>
                  <Input
                    id="serial-number"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    placeholder="Identifiant configuré sur la pointeuse"
                    className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[#e2e8f0] placeholder:text-[#4a5568]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ehome-key" className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599]">
                    Clé ISUP / eHome
                  </Label>
                  <Input
                    id="ehome-key"
                    type="password"
                    autoComplete="off"
                    value={ehomeKey}
                    onChange={(e) => setEhomeKey(e.target.value)}
                    placeholder="Clé spécifique au terminal"
                    className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-xs text-[#e2e8f0] placeholder:text-[#4a5568]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="device-password" className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599]">
                    Mot de passe
                  </Label>
                  <Input
                    id="device-password"
                    type="password"
                    value={devicePassword}
                    onChange={(e) => setDevicePassword(e.target.value)}
                    placeholder="requis"
                    className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] text-[#e2e8f0] placeholder:text-[#4a5568]"
                  />
                </div>

                {submitMessage && (
                  <p className="border border-[#22c55e]/30 bg-[#0d2a1a]/60 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#22c55e]">
                    {submitMessage}
                  </p>
                )}

                {submitError && (
                  <p className="border border-[#ef4444]/30 bg-[#2a0e0e]/60 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#ef4444]">
                    {submitError}
                  </p>
                )}

                <Button
                  className="h-9 w-full rounded-none border border-[#f97316] bg-[#f97316] font-display text-[12px] font-bold uppercase tracking-[0.12em] text-[#0b0d13] hover:bg-[#fb923c]"
                  onClick={handleCreateDevice}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                  {isSubmitting ? "Ajout en cours..." : "Ajouter via API"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* ── Edit device dialog ── */}
          <Dialog open={editDeviceOpen} onOpenChange={setEditDeviceOpen}>
            <DialogContent className="max-w-lg rounded-none border border-[#1c2133] bg-[#111318] text-[#e2e8f0]">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2.5 font-display text-base font-bold uppercase tracking-[0.06em] text-[#e2e8f0]">
                  <div className="flex size-9 items-center justify-center bg-[#0d1e2e] text-[#60a5fa]">
                    <Settings className="h-4 w-4" />
                  </div>
                  Modifier l&apos;appareil
                </DialogTitle>
                <DialogDescription className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599]">
                  Nom et champs autorises par le backend.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-device-name" className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599]">
                    Nom
                  </Label>
                  <Input
                    id="edit-device-name"
                    value={editName}
                    onChange={(event) => setEditName(event.target.value)}
                    placeholder="Nom de l'appareil"
                    className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] text-[#e2e8f0] placeholder:text-[#4a5568]"
                  />
                </div>

                {updateError && (
                  <p className="border border-[#ef4444]/30 bg-[#2a0e0e]/60 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#ef4444]">
                    {updateError}
                  </p>
                )}

                <Button
                  className="h-9 w-full rounded-none border border-[#f97316] bg-[#f97316] font-display text-[12px] font-bold uppercase tracking-[0.12em] text-[#0b0d13] hover:bg-[#fb923c]"
                  onClick={handleUpdateDevice}
                  disabled={isUpdatingDevice}
                >
                  {isUpdatingDevice ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {isUpdatingDevice ? "Enregistrement..." : "Enregistrer"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* ── Device details dialog ── */}
          <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
            <DialogContent className="max-w-2xl rounded-none border border-[#1c2133] bg-[#111318] text-[#e2e8f0]">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3 font-display text-base font-bold uppercase tracking-[0.06em] text-[#e2e8f0]">
                  {selectedDevice && (
                    <>
                      {(() => {
                        const Icon = getDeviceIcon(selectedDevice.type)
                        const tone = statusToTone[selectedDevice.status]
                        const styles = deviceToneClass[tone]
                        return (
                          <div className={`flex size-10 items-center justify-center ${styles.bg} ${styles.text}`}>
                            <Icon className="h-5 w-5" />
                          </div>
                        )
                      })()}
                      <div className="min-w-0">
                        <span className="block truncate">{selectedDevice.name}</span>
                        <p className="mt-0.5 font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-[#7a8599]">
                          {getDeviceTypeLabel(selectedDevice.type)}
                        </p>
                      </div>
                    </>
                  )}
                </DialogTitle>
              </DialogHeader>

              {selectedDevice && (
                <Tabs value={detailsTab} onValueChange={setDetailsTab} className="mt-2">
                  <TabsList className="grid w-full grid-cols-3 rounded-none border border-[#1c2133] bg-[#0b0d13] p-1">
                    <TabsTrigger
                      value="info"
                      className="rounded-none font-mono text-[10px] uppercase tracking-[0.12em] data-[state=active]:bg-[#f97316] data-[state=active]:text-[#0b0d13]"
                    >
                      Informations
                    </TabsTrigger>
                    <TabsTrigger
                      value="network"
                      className="rounded-none font-mono text-[10px] uppercase tracking-[0.12em] data-[state=active]:bg-[#f97316] data-[state=active]:text-[#0b0d13]"
                    >
                      Reseau
                    </TabsTrigger>
                    <TabsTrigger
                      value="activity"
                      className="rounded-none font-mono text-[10px] uppercase tracking-[0.12em] data-[state=active]:bg-[#f97316] data-[state=active]:text-[#0b0d13]"
                    >
                      Activite
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="info" className="mt-3 space-y-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="border border-[#1c2133] bg-[#0b0d13] p-3">
                        <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#4a5568]">Modele</p>
                        <p className="mt-1 text-sm font-medium text-[#e2e8f0]">{selectedDevice.model}</p>
                      </div>
                      <div className="border border-[#1c2133] bg-[#0b0d13] p-3">
                        <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#4a5568]">Serie</p>
                        <p className="mt-1 font-mono text-sm tabular-nums text-[#e2e8f0]">{selectedDevice.serialNumber}</p>
                      </div>
                      <div className="border border-[#1c2133] bg-[#0b0d13] p-3">
                        <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#4a5568]">Localisation</p>
                        <p className="mt-1 text-sm font-medium text-[#e2e8f0]">{selectedDevice.location}</p>
                      </div>
                      <div className="border border-[#1c2133] bg-[#0b0d13] p-3">
                        <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#4a5568]">Firmware</p>
                        <p className="mt-1 text-sm font-medium tabular-nums text-[#e2e8f0]">{selectedDevice.firmware}</p>
                      </div>
                    </div>

                    {(() => {
                      const tone = statusToTone[selectedDevice.status]
                      const styles = deviceToneClass[tone]
                      const StatusIcon =
                        selectedDevice.status === "online"
                          ? CheckCircle2
                          : selectedDevice.status === "warning"
                            ? AlertTriangle
                            : WifiOff
                      return (
                        <div className={`relative flex items-center gap-3 border border-[#1c2133] bg-[#0b0d13] p-3`}>
                          <div className={`absolute left-0 top-0 h-full w-[3px] ${styles.bar}`} />
                          <div className={`flex size-8 items-center justify-center ${styles.bg} ${styles.text}`}>
                            <StatusIcon className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#e2e8f0]">
                              {selectedDevice.status === "online"
                                ? "En ligne"
                                : selectedDevice.status === "warning"
                                  ? "Connexion instable"
                                  : "Hors ligne"}
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599]">
                              Derniere activite : {selectedDevice.lastSeen}
                            </p>
                          </div>
                        </div>
                      )
                    })()}

                    <Button
                      variant="outline"
                      className="h-9 w-full rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599] hover:border-[#60a5fa]/60 hover:text-[#60a5fa]"
                      disabled={configuringDeviceId === selectedDevice.id}
                      onClick={() => void handleOpenDeviceConfiguration(selectedDevice)}
                    >
                      {configuringDeviceId === selectedDevice.id ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <ExternalLink className="mr-2 h-4 w-4" />
                      )}
                      {configuringDeviceId === selectedDevice.id ? "Ouverture..." : "Interface de configuration"}
                    </Button>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <Button
                        variant="outline"
                        className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599] hover:border-[#22c55e]/60 hover:text-[#22c55e]"
                        disabled={verifyingDeviceId === selectedDevice.id}
                        onClick={() => void handleVerifyDevice(selectedDevice)}
                      >
                        {verifyingDeviceId === selectedDevice.id ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Power className="mr-2 h-4 w-4" />
                        )}
                        {verifyingDeviceId === selectedDevice.id ? "Verification..." : "Verifier"}
                      </Button>
                      <Button
                        variant="outline"
                        className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599] hover:border-[#a78bfa]/60 hover:text-[#a78bfa]"
                        disabled={diagnosingDeviceId === selectedDevice.id}
                        onClick={() => void handleRunDiagnostics(selectedDevice)}
                      >
                        {diagnosingDeviceId === selectedDevice.id ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Activity className="mr-2 h-4 w-4" />
                        )}
                        {diagnosingDeviceId === selectedDevice.id ? "Diagnostic..." : "Diagnostiquer"}
                      </Button>
                      <Button
                        variant="outline"
                        className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599] hover:border-[#60a5fa]/60 hover:text-[#60a5fa]"
                        disabled={syncingDeviceId === selectedDevice.id}
                        onClick={() => void handleSyncDevice(selectedDevice)}
                      >
                        {syncingDeviceId === selectedDevice.id ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <RefreshCcw className="mr-2 h-4 w-4" />
                        )}
                        {syncingDeviceId === selectedDevice.id ? "Synchronisation..." : "Synchroniser"}
                      </Button>
                      <Button
                        variant="outline"
                        className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599] hover:border-[#f97316]/60 hover:text-[#f97316]"
                        onClick={() => {
                          setDetailsOpen(false)
                          openEditDevice(selectedDevice)
                        }}
                      >
                        <Settings className="mr-2 h-4 w-4" />
                        Modifier
                      </Button>
                    </div>
                  </TabsContent>

                  <TabsContent value="network" className="mt-3 space-y-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="border border-[#1c2133] bg-[#0b0d13] p-3">
                        <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#4a5568]">IP</p>
                        <p className="mt-1 font-mono text-sm tabular-nums text-[#e2e8f0]">{selectedDevice.ipAddress}</p>
                      </div>
                      <div className="border border-[#1c2133] bg-[#0b0d13] p-3">
                        <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#4a5568]">MAC</p>
                        <p className="mt-1 font-mono text-sm text-[#e2e8f0]">{selectedDevice.macAddress}</p>
                      </div>
                    </div>

                    <div className="border border-[#1c2133] bg-[#0b0d13] p-3">
                      <div className="flex items-center gap-2">
                        <div className="flex size-7 items-center justify-center bg-[#1e1530] text-[#a78bfa]">
                          <Activity className="h-4 w-4" />
                        </div>
                        <span className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#e2e8f0]">
                          Diagnostics
                        </span>
                      </div>
                      <div className="mt-3 grid gap-2">
                        <div className="flex items-center justify-between border border-[#1c2133] bg-[#111318] px-3 py-2">
                          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599]">Latence</span>
                          <span className="font-mono text-sm font-semibold tabular-nums text-[#e2e8f0]">
                            {getDiagnosticsSnapshot(selectedDevice).latency}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border border-[#1c2133] bg-[#111318] px-3 py-2">
                          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599]">Paquets perdus</span>
                          <span className="font-mono text-sm font-semibold tabular-nums text-[#e2e8f0]">
                            {getDiagnosticsSnapshot(selectedDevice).packetLoss}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border border-[#1c2133] bg-[#111318] px-3 py-2">
                          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599]">Uptime</span>
                          <span className="font-mono text-sm font-semibold tabular-nums text-[#e2e8f0]">
                            {getDiagnosticsSnapshot(selectedDevice).uptime}
                          </span>
                        </div>
                      </div>
                      <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.1em] text-[#7a8599]">
                        {getDiagnosticsSnapshot(selectedDevice).message}
                      </p>
                    </div>
                  </TabsContent>

                  <TabsContent value="activity" className="mt-3 space-y-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <article className="relative border border-[#1c2133] bg-[#0b0d13] p-3">
                        <div className="absolute left-0 top-0 h-full w-[3px] bg-[#f97316]" />
                        <div className="flex items-center gap-3">
                          <div className="flex size-10 items-center justify-center bg-[#2a1408] text-[#f97316]">
                            <Zap className="size-5" />
                          </div>
                          <div>
                            <p className="font-display text-2xl font-bold leading-none tabular-nums text-[#f97316]">
                              {selectedDevice.todayEvents}
                            </p>
                            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#4a5568]">
                              Events
                            </p>
                          </div>
                        </div>
                      </article>
                      <article className="relative border border-[#1c2133] bg-[#0b0d13] p-3">
                        <div className="absolute left-0 top-0 h-full w-[3px] bg-[#60a5fa]" />
                        <div className="flex items-center gap-3">
                          <div className="flex size-10 items-center justify-center bg-[#0d1e2e] text-[#60a5fa]">
                            <Clock className="size-5" />
                          </div>
                          <div>
                            <p className="font-display text-2xl font-bold leading-none tabular-nums text-[#60a5fa]">
                              {selectedDevice.connectedUsers}
                            </p>
                            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#4a5568]">
                              Utilisateurs
                            </p>
                          </div>
                        </div>
                      </article>
                    </div>
                  </TabsContent>
                </Tabs>
              )}
            </DialogContent>
          </Dialog>

          {/* ── Delete confirmation ── */}
          <Dialog open={!!pendingDeleteDevice} onOpenChange={(open) => !open && setPendingDeleteDevice(null)}>
            <DialogContent className="max-w-lg rounded-none border border-[#1c2133] bg-[#111318] text-[#e2e8f0]">
              <DialogHeader>
                <DialogTitle className="font-display text-base font-bold uppercase tracking-[0.06em] text-[#e2e8f0]">
                  Supprimer l&apos;appareil
                </DialogTitle>
                <DialogDescription className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599]">
                  Cette action supprimera {pendingDeleteDevice ? `"${pendingDeleteDevice.name}"` : "l'appareil"} de l&apos;inventaire.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setPendingDeleteDevice(null)}
                  disabled={deletingDeviceId !== null}
                  className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599] hover:text-[#e2e8f0]"
                >
                  Annuler
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => void confirmDeleteDevice()}
                  disabled={!pendingDeleteDevice || deletingDeviceId !== null}
                  className="h-9 rounded-none border border-[#ef4444] bg-[#ef4444] font-display text-[12px] font-bold uppercase tracking-[0.12em] text-[#0b0d13] hover:bg-[#f87171]"
                >
                  {deletingDeviceId !== null ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Supprimer
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* ── Restart confirmation ── */}
          <Dialog open={!!pendingRestartDevice} onOpenChange={(open) => !open && setPendingRestartDevice(null)}>
            <DialogContent className="max-w-lg rounded-none border border-[#1c2133] bg-[#111318] text-[#e2e8f0]">
              <DialogHeader>
                <DialogTitle className="font-display text-base font-bold uppercase tracking-[0.06em] text-[#e2e8f0]">
                  Redemarrer l&apos;appareil
                </DialogTitle>
                <DialogDescription className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599]">
                  Le redemarrage de {pendingRestartDevice ? `"${pendingRestartDevice.name}"` : "cet appareil"} peut interrompre temporairement les passages.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setPendingRestartDevice(null)}
                  disabled={restartingDeviceId !== null}
                  className="h-9 rounded-none border-[#1c2133] bg-[#1a1f2e] font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a8599] hover:text-[#e2e8f0]"
                >
                  Annuler
                </Button>
                <Button
                  onClick={() => void confirmRestartDevice()}
                  disabled={!pendingRestartDevice || restartingDeviceId !== null}
                  className="h-9 rounded-none border border-[#f97316] bg-[#f97316] font-display text-[12px] font-bold uppercase tracking-[0.12em] text-[#0b0d13] hover:bg-[#fb923c]"
                >
                  {restartingDeviceId !== null ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Redemarrer
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* ── Add device by IP ── */}
          <AddDeviceByIpDialog
            open={addByIpOpen}
            onOpenChange={setAddByIpOpen}
            tenants={tenants}
            defaultTenantCode={tenantCode}
            onDiscover={handleDiscoverDevice}
            onRegister={handleRegisterDeviceByIp}
          />
        </main>
      </div>
    </div>
  )
}
