import { PendingFeaturePage } from "@/components/dashboard/pending-feature"

export default function Page() {
  return <PendingFeaturePage {...{
  "title": {
    "fr": "Vidéosurveillance",
    "en": "Video surveillance"
  },
  "description": {
    "fr": "Les flux vidéo et les alertes de vidéosurveillance ne sont pas encore reliés à des équipements réels.",
    "en": "Video streams and surveillance alerts are not yet connected to real equipment."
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
