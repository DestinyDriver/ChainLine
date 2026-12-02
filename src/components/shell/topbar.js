"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, ChevronDown, LogOut } from "lucide-react";
import { SearchInput } from "./search-input";

const ROLE_LABEL = { CONTRACTOR: "Contractor", ENGINEER: "Engineer", PM: "Project manager", ADMIN: "Admin" };

function useOutside(ref, onOut) {
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && onOut();
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [ref, onOut]);
}

export function Topbar({ user, packages, activeId, pending }) {
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const menuRef = useRef(null);
  useOutside(menuRef, () => setMenu(false));

  function pickPackage(id) {
    document.cookie = `cl_pkg=${id}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const initials = user.name.replace(/^Er\.\s*/, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("");

  return (
    <header className="h-[52px] sticky top-0 z-30 bg-surface border-b border-line px-4 md:px-6 flex items-center gap-4">
      <label className="flex items-center gap-2 shrink-0">
        <span className="hidden lg:block text-[11px] uppercase tracking-wide text-ink-3 font-medium">Package</span>
        <div className="relative">
          <select
            value={activeId ?? ""}
            onChange={(e) => pickPackage(e.target.value)}
            className="appearance-none h-8 pl-2.5 pr-7 rounded border border-line bg-surface text-[13px] font-medium outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 cursor-pointer"
          >
            {packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-3 pointer-events-none" />
        </div>
      </label>

      <div className="flex-1 flex justify-center">
        <SearchInput />
      </div>

      <Link href="/rfis?mine=1" className="relative p-1.5 rounded hover:bg-surface-low text-ink-2" title="RFIs waiting on you">
        <Bell className="w-[18px] h-[18px]" />
        {pending > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-rejected text-white text-[10px] font-semibold flex items-center justify-center">
            {pending > 99 ? "99+" : pending}
          </span>
        )}
      </Link>

      <div ref={menuRef} className="relative">
        <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2.5 pl-1 pr-2 h-9 rounded hover:bg-surface-low">
          <span className="w-7 h-7 rounded-full bg-primary-container text-primary text-[11px] font-semibold flex items-center justify-center">{initials}</span>
          <span className="hidden sm:block text-left">
            <span className="block text-[12.5px] font-medium leading-4">{user.name}</span>
            <span className="block text-[11px] text-ink-3 leading-4">{ROLE_LABEL[user.role]}</span>
          </span>
        </button>
        <AnimatePresence>
          {menu && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.12 }}
              className="absolute right-0 mt-1 w-56 bg-surface border border-line rounded-md shadow-[var(--shadow-float)] py-1 z-40"
            >
              <div className="px-3 py-2 border-b border-line">
                <p className="text-[12.5px] font-medium">{user.name}</p>
                <p className="text-[11.5px] text-ink-3">{user.company}</p>
              </div>
              <button onClick={logout} className="w-full flex items-center gap-2 px-3 py-2 text-[13px] hover:bg-surface-low text-ink-2">
                <LogOut className="w-4 h-4" /> Sign out
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
