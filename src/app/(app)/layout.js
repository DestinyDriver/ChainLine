import { requireUser } from "@/lib/auth";
import { getPackages, pendingForUser } from "@/lib/package-context";
import { MobileNav, Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { ToastProvider } from "@/components/ui/toast";

export default async function AppLayout({ children }) {
  const user = await requireUser();
  const [{ packages, active }, pending] = await Promise.all([getPackages(user), pendingForUser(user)]);

  return (
    <ToastProvider>
      <div className="min-h-screen flex">
        <Sidebar role={user.role} subtitle={active ? `${active.code} · ${active.contractor}` : "No package"} />
        <div className="flex-1 min-w-0 flex flex-col">
          <Topbar user={{ name: user.name, role: user.role, company: user.company }} packages={packages} activeId={active?.id} pending={pending} />
          <MobileNav role={user.role} />
          <main className="flex-1 px-4 md:px-6 py-6 max-w-[1480px] w-full mx-auto">{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}
