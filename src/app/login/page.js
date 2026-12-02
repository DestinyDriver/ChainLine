"use client";
import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Spotlight } from "@/components/fx/spotlight";
import { LogoMark } from "@/components/logo";

const DEMO = [
  { label: "Contractor", who: "Vikram Patil · Shree Infra", email: "shree@chainline.in" },
  { label: "Engineer", who: "Er. R. Sharma", email: "r.sharma@chainline.in" },
  { label: "Engineer", who: "Er. A. Mehta", email: "a.mehta@chainline.in" },
  { label: "Project manager", who: "Anjali Rao", email: "pm@chainline.in" },
  { label: "Admin", who: "Kavita Nair", email: "admin@chainline.in" },
];

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null); // "form" or the demo email being signed in

  async function signIn(e, creds) {
    e?.preventDefault();
    const body = creds ?? { email, password };
    if (creds) {
      // Show which account is being used.
      setEmail(creds.email);
      setPassword(creds.password);
    }
    setBusy(creds ? creds.email : "form");
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({ error: `Server error (${res.status}). Is the database running?` }));
      if (!res.ok) throw new Error(data.error ?? "Sign-in failed");
      // Full page load so the new session cookie is used everywhere (middleware + server components).
      window.location.assign(data.role === "CONTRACTOR" || data.role === "ENGINEER" ? "/rfis" : "/dashboard");
    } catch (err) {
      setError(err.message === "Failed to fetch" ? "Can't reach the server. Is the app running?" : err.message);
      setBusy(null);
    }
  }

  return (
    <main className="relative min-h-screen grid-paper flex items-center justify-center px-4 py-12 overflow-hidden">
      <Spotlight />
      <div className="relative w-full max-w-[920px] grid md:grid-cols-[1fr_380px] gap-10 items-center">
        <section className="hidden md:block">
          <div className="flex items-center gap-2.5 mb-8">
            <LogoMark />
            <span className="text-[15px] font-semibold tracking-tight">ChainLine</span>
          </div>
          <h1 className="text-[34px] leading-[40px] font-bold tracking-[-0.02em] max-w-[440px]">
            Progress that comes only from approved inspections.
          </h1>
          <p className="mt-4 text-ink-2 max-w-[420px] text-[14px] leading-[22px]">
            Raise and inspect RFIs layer by layer along the chainage. Every km on the dashboard traces back to an
            engineer&apos;s approval.
          </p>
          <div className="mt-8 space-y-1.5 max-w-[420px]" aria-hidden="true">
            {[
              ["BC", 8],
              ["DBM", 15],
              ["WMM", 30],
              ["GSB", 45],
              ["Subgrade", 70],
              ["Embankment", 80],
            ].map(([name, pct]) => (
              <div key={name} className="flex items-center gap-3">
                <span className="w-[76px] text-[11px] text-ink-3">{name}</span>
                <div className="flex-1 h-2.5 rounded-sm hatched overflow-hidden">
                  <div className="h-full bg-approved-seg" style={{ width: `${pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-surface border border-line rounded-md shadow-[var(--shadow-float)] p-6">
          <div className="md:hidden flex items-center gap-2.5 mb-5">
            <LogoMark />
            <span className="text-[15px] font-semibold">ChainLine</span>
          </div>
          <h2 className="text-[16px] font-semibold">Sign in</h2>
          <p className="text-ink-3 text-[12px] mt-0.5">Use your project account.</p>
          <form onSubmit={signIn} className="mt-5 space-y-3">
            <label className="block">
              <span className="text-[12px] font-medium text-ink-2">Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full h-9 px-3 rounded border border-line bg-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
                placeholder="name@chainline.in"
              />
            </label>
            <label className="block">
              <span className="text-[12px] font-medium text-ink-2">Password</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full h-9 px-3 rounded border border-line bg-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
              />
            </label>
            {error && <p className="text-rejected text-[12px]">{error}</p>}
            <button
              disabled={!!busy}
              className="w-full h-9 rounded bg-primary hover:bg-primary-hover text-white font-medium flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {busy === "form" ? <Loader2 className="w-4 h-4 animate-spin" /> : "Sign in"}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-line">
            <p className="text-[11px] font-medium uppercase tracking-wide text-ink-3 mb-2">Demo accounts · password123</p>
            <ul className="space-y-1">
              {DEMO.map((d) => (
                <li key={d.email}>
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={(e) => signIn(e, { email: d.email, password: "password123" })}
                    className={`group w-full flex items-center justify-between px-2.5 py-1.5 rounded text-left transition-colors disabled:cursor-wait ${
                      busy === d.email ? "bg-primary-container" : "hover:bg-surface-low"
                    } ${busy && busy !== d.email ? "opacity-50" : ""}`}
                  >
                    <span>
                      <span className="text-[12px] font-medium">{d.label}</span>
                      <span className="text-[12px] text-ink-3"> · {d.who}</span>
                    </span>
                    {busy === d.email ? (
                      <span className="flex items-center gap-1.5 text-[11.5px] text-primary font-medium">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Signing in…
                      </span>
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5 text-ink-3 group-hover:text-primary transition-transform group-hover:translate-x-0.5" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}
