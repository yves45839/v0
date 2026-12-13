import { PendingFeaturePage } from "@/components/dashboard/pending-feature"

export default function AlertsPage() {
  return <PendingFeaturePage title={{ fr: "Alertes et incidents", en: "Alerts and incidents" }} description={{ fr: "La gestion des incidents et des règles d’alerte n’est pas encore reliée au serveur. Les événements réels sont consultables dans les journaux d’accès.", en: "Incident management and alert rules are not yet connected to the server. Actual events are available in the access logs." }} next={{ href: "/access-logs", label: { fr: "Consulter les journaux d’accès", en: "Open access logs" } }} />
}
