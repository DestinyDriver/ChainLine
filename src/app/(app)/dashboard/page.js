import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getPackages } from "@/lib/package-context";
import { getDashboard } from "@/lib/progress-service";
import { formatChainage } from "@/lib/domain/chainage";
import { fmtDate, fmtLength } from "@/lib/format";
import { Card, EmptyState, PageHeader } from "@/components/ui/page-header";
import { StatusPill } from "@/components/ui/status-pill";
import { ProgressChart } from "./progress-chart";

export const metadata = { title: "Progress dashboard — ChainLine" };

export default async function DashboardPage() {
  const user = await requireUser();
  const { active } = await getPackages(user);
  if (!active) return <EmptyState title="No package assigned" />;
  const d = await getDashboard(active);

  return (
    <>
      <PageHeader
        title="Progress dashboard"
        subtitle={`${active.code} · ${active.name} · ${active.contractor} · worked out only from approved RFIs`}
        actions={
          <Link href="/strip" className="h-8 px-3 rounded border border-line bg-surface hover:bg-surface-low text-[13px] font-medium inline-flex items-center">
            Open strip view
          </Link>
        }
      />

      {/* KPI row: one tile per layer, bottom layer first */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-5">
        {d.kpis.map((k) => (
          <div key={k.id} className="bg-surface border border-line rounded p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold">{k.name}</span>
              <span className="mono text-[11px] text-ink-3">{k.pct.toFixed(1)}%</span>
            </div>
            <p className="mt-1.5 mono text-[20px] font-semibold leading-7 tracking-tight">
              {k.km.toFixed(2)}
              <span className="text-[12px] text-ink-3 font-normal"> / {d.lengthKm} km</span>
            </p>
            <div className="mt-2 h-1.5 rounded-full bg-surface-mid overflow-hidden relative">
              <div className="absolute inset-y-0 left-0 bg-approved-seg rounded-full" style={{ width: `${Math.min(100, k.pct)}%` }} />
              {k.plannedNow > 0 && (
                <div className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-ink" style={{ left: `${Math.min(100, (k.plannedNow / d.lengthKm) * 100)}%` }} title={`Plan today: ${k.plannedNow.toFixed(2)} km`} />
              )}
            </div>
            <p className={`mt-2 text-[11.5px] ${k.daysBehind > 0 ? "text-rejected font-semibold" : "text-approved"}`}>
              {k.daysBehind == null ? <span className="text-ink-3 font-normal">No plan loaded</span> : k.daysBehind > 0 ? `▲ ${k.daysBehind} days behind plan` : "On or ahead of plan"}
            </p>
          </div>
        ))}
      </div>

      <Card
        title="Planned vs actual cumulative km"
        subtitle="Planned is dashed, actual is solid. Actual comes only from approved stretches, counted once."
        className="mb-5"
      >
        {d.hasPlan ? <ProgressChart series={d.series} layers={d.layers} /> : <EmptyState title="No monthly plan loaded" body="The project manager can upload one from Monthly plan." />}
      </Card>

      <div className="grid xl:grid-cols-2 gap-5">
        <Card title="Stuck stretches" subtitle="Approved over 30 days ago, next layer not started · sorted by days idle" bodyClass="p-0">
          {d.stuck.length === 0 ? (
            <EmptyState title="Nothing stuck" />
          ) : (
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-[12.5px]">
                <thead className="sticky top-0 bg-surface-low">
                  <tr className="text-left text-[11.5px] text-ink-2 border-b border-line">
                    <th className="font-medium px-4 py-2 whitespace-nowrap">Layer</th>
                    <th className="font-medium px-3 py-2">Chainage</th>
                    <th className="font-medium px-3 py-2">Length</th>
                    <th className="font-medium px-3 py-2">Last approved</th>
                    <th className="font-medium px-3 py-2">Waiting for</th>
                    <th className="font-medium px-4 py-2 text-right">Idle</th>
                  </tr>
                </thead>
                <tbody>
                  {d.stuck.map((s) => (
                    <tr key={`${s.layer}-${s.from}`} className="border-b border-line last:border-0 hover:bg-surface-low/70">
                      <td className="px-4 py-2 font-medium">{s.layer}</td>
                      <td className="px-3 py-2 mono whitespace-nowrap">
                        <Link className="text-primary hover:underline" href={`/strip?from=${formatChainage(Math.max(0, s.from - 200))}&to=${formatChainage(Math.min(20000, s.to + 200))}`}>
                          {formatChainage(s.from)} – {formatChainage(s.to)}
                        </Link>
                      </td>
                      <td className="px-3 py-2 mono text-ink-2 whitespace-nowrap">{fmtLength(s.to - s.from)}</td>
                      <td className="px-3 py-2 mono text-ink-2 whitespace-nowrap">{fmtDate(s.lastApproved)}</td>
                      <td className="px-3 py-2 text-ink-2 whitespace-nowrap">{s.nextLayer} not started</td>
                      <td className={`px-4 py-2 mono text-right font-semibold whitespace-nowrap ${s.idleDays > 60 ? "text-rejected" : "text-inspection"}`}>{s.idleDays} d</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Waiting for inspection > 48h" subtitle="Submitted or scheduled, not yet inspected" bodyClass="p-0">
          {d.waiting.length === 0 ? (
            <EmptyState title="No RFI is waiting over 48 hours" />
          ) : (
            <table className="w-full text-[12.5px]">
              <thead className="bg-surface-low">
                <tr className="text-left text-[11.5px] text-ink-2 border-b border-line">
                  <th className="font-medium px-4 py-2">RFI no.</th>
                  <th className="font-medium px-3 py-2">Chainage</th>
                  <th className="font-medium px-3 py-2">Status</th>
                  <th className="font-medium px-3 py-2">Engineer</th>
                  <th className="font-medium px-4 py-2 text-right">Waiting</th>
                </tr>
              </thead>
              <tbody>
                {d.waiting.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0 hover:bg-surface-low/70">
                    <td className="px-4 py-2">
                      <Link href={`/rfis/${r.id}`} className="mono font-medium text-primary hover:underline">
                        {r.number}
                      </Link>
                    </td>
                    <td className="px-3 py-2 mono whitespace-nowrap">
                      {formatChainage(r.fromM)} – {formatChainage(r.toM)}
                    </td>
                    <td className="px-3 py-2">
                      <StatusPill status={r.status} />
                    </td>
                    <td className="px-3 py-2 text-ink-2">{r.engineer?.name ?? "Unassigned"}</td>
                    <td className="px-4 py-2 mono text-right font-semibold text-rejected">{Math.round(r.hoursWaiting)}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </>
  );
}
