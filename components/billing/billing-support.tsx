import { PendingFeature } from "@/components/dashboard/pending-feature"

export function BillingSupport() {
  return <PendingFeature title={{ fr: "Tickets et support", en: "Tickets & support" }} description={{ fr: "La création et le suivi des tickets ne sont pas encore reliés à un service de support. Aucun ticket ne sera créé depuis cet écran.", en: "Ticket creation and tracking are not yet connected to a support service. No ticket will be created from this screen." }} />
}
