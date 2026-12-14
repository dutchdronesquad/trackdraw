import DashboardAppSidebar from "@/components/dashboard/AppSidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import type { loadDashboard } from "@/page-loaders/dashboard";
export default function DashboardLayout({
  data,
  children,
}: {
  data: Awaited<ReturnType<typeof loadDashboard>>;
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider
      style={
        {
          "--header-height": "calc(var(--spacing) * 12)",
          "--sidebar-width": "17rem",
          "--radius": "0.625rem",
        } as React.CSSProperties
      }
    >
      <DashboardAppSidebar
        currentUser={data.currentUser}
        visibleModules={data.visibleModules}
        itemBadges={data.itemBadges}
      />
      <SidebarInset className="ml-0!">{children}</SidebarInset>
    </SidebarProvider>
  );
}
