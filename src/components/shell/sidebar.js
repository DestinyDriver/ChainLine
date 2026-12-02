"use client";
// Collapsible sidebar (adapted from Aceternity "Sidebar"): animates width, labels fade.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BarChart3, ClipboardList, FileUp, GanttChartSquare, PanelLeftClose, PanelLeftOpen, PlusCircle, Settings2 } from "lucide-react";
import { LogoMark } from "@/components/logo";

const NAV = [
  { href: "/dashboard", label: "Progress dashboard", icon: BarChart3 },
  { href: "/strip", label: "Chainage strip", icon: GanttChartSquare },
  { href: "/rfis", label: "RFI list", icon: ClipboardList },
  { href: "/rfis/new", label: "Raise new RFI", icon: PlusCircle, roles: ["CONTRACTOR"] },
  { href: "/plan", label: "Monthly plan", icon: FileUp, roles: ["PM", "ADMIN"] },
  { href: "/admin", label: "Admin", icon: Settings2, roles: ["ADMIN"] },
];

export function Sidebar({ role, subtitle }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(true);

  useEffect(() => {
    try {
      if (localStorage.getItem("cl_sidebar") === "0") setOpen(false);
    } catch {}
  }, []);

  function toggle() {
    setOpen((o) => {
      try {
        localStorage.setItem("cl_sidebar", o ? "0" : "1");
      } catch {}
      return !o;
    });
  }

  const items = NAV.filter((n) => !n.roles || n.roles.includes(role));
  const isActive = (href) => (href === "/rfis" ? pathname === "/rfis" || /^\/rfis\/\d+/.test(pathname) : pathname.startsWith(href));

  return (
    <motion.aside
      animate={{ width: open ? 240 : 64 }}
      transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
      className="hidden md:flex sticky top-0 h-screen shrink-0 bg-surface border-r border-line flex-col justify-between overflow-hidden"
    >
      <div>
        <div className="h-[52px] px-[18px] border-b border-line flex items-center gap-2.5">
          <LogoMark />
          <AnimatePresence initial={false}>
            {open && (
              <motion.div initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -6 }} className="min-w-0">
                <p className="text-[14px] font-semibold leading-4 tracking-tight">ChainLine</p>
                <p className="text-[11px] text-ink-3 leading-4 truncate">{subtitle}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <nav className="p-3 space-y-0.5">
          {items.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                title={open ? undefined : label}
                className={`relative flex items-center gap-3 h-8 px-2.5 rounded text-[13px] transition-colors duration-100 ${
                  active ? "text-primary font-semibold" : "text-ink-2 hover:text-ink hover:bg-surface-low"
                }`}
              >
                {active && (
                  <motion.span layoutId="nav-active" className="absolute inset-0 rounded bg-primary-container" transition={{ type: "spring", stiffness: 500, damping: 40 }} />
                )}
                <Icon className="relative w-[17px] h-[17px] shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative whitespace-nowrap">
                      {label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </Link>
            );
          })}
        </nav>
      </div>
      <button onClick={toggle} className="m-3 flex items-center gap-3 h-8 px-2.5 rounded text-ink-3 hover:text-ink hover:bg-surface-low text-[12px]">
        {open ? <PanelLeftClose className="w-[17px] h-[17px] shrink-0" /> : <PanelLeftOpen className="w-[17px] h-[17px] shrink-0" />}
        {open && <span className="whitespace-nowrap">Collapse sidebar</span>}
      </button>
    </motion.aside>
  );
}

export function MobileNav({ role }) {
  const pathname = usePathname();
  const items = NAV.filter((n) => !n.roles || n.roles.includes(role));
  return (
    <nav className="md:hidden flex gap-1 overflow-x-auto px-4 py-2 border-b border-line bg-surface">
      {items.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          className={`shrink-0 h-7 px-2.5 rounded text-[12px] flex items-center ${pathname === href ? "bg-primary-container text-primary font-semibold" : "text-ink-2"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
