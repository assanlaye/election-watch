import { redirect } from "next/navigation";

export default function SubmissionsRedirectPage() {
  redirect("/admin/publish");
}
