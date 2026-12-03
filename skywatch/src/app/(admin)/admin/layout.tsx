import { RoleFrame } from "@/components/layout/RoleFrame";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <RoleFrame role="admin">{children}</RoleFrame>;
}
