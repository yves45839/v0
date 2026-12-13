import { redirect } from "next/navigation"

export default function WeeklyPlanningPage() {
  redirect("/planning?view=team")
}
