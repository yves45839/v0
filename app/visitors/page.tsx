import { PendingFeaturePage } from "@/components/dashboard/pending-feature"

export default function Page() {
  return <PendingFeaturePage {...{
  "title": {
    "fr": "Visiteurs",
    "en": "Visitors"
  },
  "description": {
    "fr": "Le pré-enregistrement des visiteurs et l’attribution des badges ne sont pas encore reliés à une base de données.",
    "en": "Visitor registration and badge assignment are not yet connected to a database."
  },
  "next": {
    "href": "/employees",
    "label": {
      "fr": "Gérer les employés",
      "en": "Manage employees"
    }
  }
}} />
}
