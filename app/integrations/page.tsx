import { PendingFeaturePage } from "@/components/dashboard/pending-feature"

export default function Page() {
  return <PendingFeaturePage {...{
  "title": {
    "fr": "Intégrations",
    "en": "Integrations"
  },
  "description": {
    "fr": "Les connecteurs externes, clés API et webhooks de ce module ne sont pas encore administrables depuis cette interface.",
    "en": "External connectors, API keys and webhooks cannot yet be managed from this screen."
  },
  "next": {
    "href": "/devices",
    "label": {
      "fr": "Gérer les équipements de pointage",
      "en": "Manage attendance devices"
    }
  }
}} />
}
