import { RoleFrame } from "@/components/layout/RoleFrame";

export default function InstitutionLayout({ children }: { children: React.ReactNode }) {
  return <RoleFrame role="institution">{children}</RoleFrame>;
}
