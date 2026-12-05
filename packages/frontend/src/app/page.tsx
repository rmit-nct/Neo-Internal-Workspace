import { redirect } from "next/navigation";

// There is no sign-in or home page yet, so the root opens the recruitment desk.
export default function RootPage() {
  redirect("/admin/applicants");
}
