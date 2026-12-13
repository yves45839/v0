import { PendingFeaturePage } from "@/components/dashboard/pending-feature"

export default function Page() {
  return <PendingFeaturePage {...{
  "title": {
    "fr": "Zones de sécurité",
    "en": "Security zones"
  },
  "description": {
    "fr": "La gestion des zones, des lecteurs et des droits d’accès de ce module n’est pas encore reliée au serveur.",
    "en": "This module's zones, readers and access permissions are not yet connected to the server."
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
