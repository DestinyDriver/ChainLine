import Link from "next/link";
import { Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getPackages } from "@/lib/package-context";
import { parseChainage } from "@/lib/domain/chainage";
import { serializeRfi } from "@/lib/rfi-service";
import { fmtAge, fmtDateTime, fmtLength, hoursSince } from "@/lib/format";
import { AnimatedTabs } from "@/components/ui/animated-tabs";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { StatusPill } from "@/components/ui/status-pill";

const TABS = [
  ["ALL", "All"],
  ["SUBMITTED", "Submitted"],
  ["SCHEDULED", "Scheduled"],
  ["INSPECTED", "Inspected"],
  ["APPROVED", "Approved"],
  ["PARTLY_APPROVED", "Partly approved"],
  ["REJECTED", "Rejected"],
  ["DRAFT", "Draft"],
];
const PAGE = 25;

export const metadata = { title: "RFIs — ChainLine" };

export default async function RfiListPage({ searchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const { active } = await getPackages(user);
  if (!active) return <EmptyState title="No package assigned" body="Ask the admin to add you to a package." />;

  const layers = await prisma.layer.findMany({ orderBy: { order: "asc" } });
  const status = TABS.some(([v]) => v === sp.status) ? sp.status : "ALL";
  const page = Math.max(1, Number(sp.page) || 1);
  const from = parseChainage(sp.from);
  const to = parseChainage(sp.to);

  const base = { packageId: active.id };
  if (sp.layer) base.layerId = Number(sp.layer);
  if (sp.q) base.number = { contains: sp.q.trim(), mode: "insensitive" };
  if (from != null) base.toM = { gt: from };
  if (to != null) base.fromM = { lt: to };
  if (user.role === "CONTRACTOR") base.contractorId = user.id;
  if (sp.mine) {
    base.OR =
      user.role === "ENGINEER"
        ? [{ status: "SUBMITTED" }, { status: { in: ["SCHEDULED", "INSPECTED"] }, engineerId: user.id }]
        : [{ status: { in: ["DRAFT", "REJECTED"] }, revisions: { none: {} } }];
  }
  const where = status === "ALL" ? base : { ...base, status };

  const [rows, total, counts] = await Promise.all([
    prisma.rfi.findMany({
      where,
      include: {
        layer: true,
        contractor: { select: { name: true, company: true } },
        engineer: { select: { name: true } },
        revisions: { select: { number: true }, take: 1 },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE,
      take: PAGE,
    }),
    prisma.rfi.count({ where }),
    prisma.rfi.groupBy({ by: ["status"], where: base, _count: true }),
  ]);
  const countOf = (s) => (s === "ALL" ? counts.reduce((a, c) => a + c._count, 0) : counts.find((c) => c.status === s)?._count ?? 0);

  const qs = (patch) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v != null && v !== "" && v !== "ALL") p.set(k, v);
    const s = p.toString();
    return s ? `/rfis?${s}` : "/rfis";
  };
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const now = Date.now();

  return (
    <>
      <PageHeader
        title="RFI list"
        subtitle={`${active.code} · ${active.name}${sp.mine ? " · waiting on you" : ""}`}
        actions={
          user.role === "CONTRACTOR" && (
            <Link href="/rfis/new" className="h-8 px-3 rounded bg-primary hover:bg-primary-hover text-white text-[13px] font-medium inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Raise new RFI
            </Link>
          )
        }
      />

      <div className="flex flex-col gap-3 mb-3">
        <AnimatedTabs
          id="rfi-status"
          active={status}
          tabs={TABS.map(([v, l]) => ({ value: v, label: l, count: countOf(v), href: qs({ status: v, page: null }) }))}
        />
        <form className="flex flex-wrap items-end gap-2" action="/rfis">
          {status !== "ALL" && <input type="hidden" name="status" value={status} />}
          {sp.mine && <input type="hidden" name="mine" value="1" />}
          <label className="text-[11px] text-ink-3 font-medium">
            Layer
            <select name="layer" defaultValue={sp.layer ?? ""} className="mt-0.5 block h-8 px-2 rounded border border-line bg-surface text-[13px] text-ink">
              <option value="">All layers</option>
              {layers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] text-ink-3 font-medium">
            From
            <input name="from" defaultValue={sp.from ?? ""} placeholder="0+000" className="mt-0.5 block w-24 h-8 px-2 rounded border border-line bg-surface text-[13px] mono text-ink" />
          </label>
          <label className="text-[11px] text-ink-3 font-medium">
            To
            <input name="to" defaultValue={sp.to ?? ""} placeholder="20+000" className="mt-0.5 block w-24 h-8 px-2 rounded border border-line bg-surface text-[13px] mono text-ink" />
          </label>
          <label className="text-[11px] text-ink-3 font-medium">
            RFI number
            <input name="q" defaultValue={sp.q ?? ""} placeholder="PKG-1/GSB/…" className="mt-0.5 block w-44 h-8 px-2 rounded border border-line bg-surface text-[13px] mono text-ink" />
          </label>
          <button className="h-8 px-3 rounded border border-line bg-surface hover:bg-surface-low text-[13px] font-medium">Apply</button>
          {(sp.layer || sp.from || sp.to || sp.q || sp.mine) && (
            <Link href={qs({ layer: null, from: null, to: null, q: null, mine: null, page: null })} className="h-8 px-2 text-[12.5px] text-primary flex items-center hover:underline">
              Clear filters
            </Link>
          )}
        </form>
      </div>

      <div className="bg-surface border border-line rounded overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState title="No RFIs match" body="Try another status or clear the filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="bg-surface-low border-b border-line text-left text-[11.5px] text-ink-2">
                  {["RFI no.", "Layer", "Chainage", "Length", "Status", "Contractor", "Engineer", "Submitted", "Age"].map((h) => (
                    <th key={h} className="font-medium px-3 py-2 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((raw) => {
                  const r = serializeRfi(raw);
                  const waiting = ["SUBMITTED", "SCHEDULED"].includes(r.status);
                  const late = waiting && hoursSince(r.submittedAt, now) > 48;
                  return (
                    <tr key={r.id} className="border-b border-line last:border-0 hover:bg-surface-low/70 transition-colors">
                      <td className="px-3 py-2 whitespace-nowrap">
                        <Link href={`/rfis/${r.id}`} className="mono font-medium text-primary hover:underline">
                          {r.number}
                        </Link>
                      </td>
                      <td className="px-3 py-2">{r.layer.name}</td>
                      <td className="px-3 py-2 mono whitespace-nowrap">
                        {r.from} – {r.to}
                      </td>
                      <td className="px-3 py-2 mono text-ink-2">{fmtLength(r.lengthM)}</td>
                      <td className="px-3 py-2">
                        <StatusPill status={r.status} />
                        {r.supersededBy && <span className="ml-1.5 text-[11px] text-ink-3">→ {r.supersededBy.split("/").pop()}</span>}
                      </td>
                      <td className="px-3 py-2 text-ink-2 whitespace-nowrap">{r.contractor.company}</td>
                      <td className="px-3 py-2 text-ink-2 whitespace-nowrap">{r.engineer?.name ?? <span className="text-ink-3">Unassigned</span>}</td>
                      <td className="px-3 py-2 mono text-ink-2 whitespace-nowrap">{fmtDateTime(r.submittedAt)}</td>
                      <td className={`px-3 py-2 mono whitespace-nowrap ${late ? "text-rejected font-semibold" : "text-ink-2"}`}>
                        {waiting ? fmtAge(r.submittedAt, now) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between px-3 h-10 border-t border-line text-[12px] text-ink-3">
          <span>
            {total === 0 ? 0 : (page - 1) * PAGE + 1}–{Math.min(page * PAGE, total)} of {total}
          </span>
          <div className="flex gap-1">
            {page > 1 && (
              <Link href={qs({ page: page - 1 })} className="h-7 px-2.5 rounded border border-line bg-surface hover:bg-surface-low text-ink flex items-center">
                Previous
              </Link>
            )}
            {page < pages && (
              <Link href={qs({ page: page + 1 })} className="h-7 px-2.5 rounded border border-line bg-surface hover:bg-surface-low text-ink flex items-center">
                Next
              </Link>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
