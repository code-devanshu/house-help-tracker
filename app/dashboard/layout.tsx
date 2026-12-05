import { AppShell } from "@/components/AppShell";
import type { ReactNode } from "react";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      <div className="mx-auto max-w-6xl">{children}</div>
    </AppShell>
  );
}
