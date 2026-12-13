import { PendingFeaturePage } from "@/components/dashboard/pending-feature"

export default function Page() {
  return <PendingFeaturePage {...{
  "title": {
    "fr": "Audit et conformité",
    "en": "Audit & compliance"
  },
  "description": {
    "fr": "L’interface de consultation des journaux et les rapports de conformité ne sont pas encore reliés à l’API d’audit.",
    "en": "The audit log interface and compliance reports are not yet connected to the audit API."
  },
  "next": {
    "href": "/reports",
    "label": {
      "fr": "Consulter les rapports de présence",
      "en": "Open attendance reports"
    }
  }
}} />
}
