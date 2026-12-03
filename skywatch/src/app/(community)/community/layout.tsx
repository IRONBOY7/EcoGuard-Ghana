import { RoleFrame } from "@/components/layout/RoleFrame";

export default function CommunityLayout({ children }: { children: React.ReactNode }) {
  return <RoleFrame role="community">{children}</RoleFrame>;
}
