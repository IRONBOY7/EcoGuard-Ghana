import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";

export default async function HomePage() {
  const store = await cookies();
  const session = await verifySessionToken(store.get(SESSION_COOKIE)?.value);

  if (!session) redirect("/login");
  if (session.status !== "active") redirect("/pending");
  redirect(`/${session.role}`);
}
