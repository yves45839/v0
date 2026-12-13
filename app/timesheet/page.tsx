import { redirect } from "next/navigation"

export default function TimesheetPage() {
  redirect("/reports?focus=corrections")
}
