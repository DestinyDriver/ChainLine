import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { getRfi } from "@/lib/rfi-service";
import { approvedRangeOf, isOpen } from "@/lib/domain/rfi-rules";
import { intersectRanges, subtractRanges } from "@/lib/domain/chainage";
import { fmtDateTime, fmtLength } from "@/lib/format";
import { StatusPill } from "@/components/ui/status-pill";
import { Card } from "@/components/ui/page-header";
import { RangeBar } from "@/components/rfi/range-bar";
import { AuditTimeline } from "@/components/rfi/audit-timeline";
import { RfiActions } from "./rfi-actions";

export default async function RfiDetailPage({ params }) {
  const user = await requireUser();
  const id = Number((await params).id);
  let data;
  try {
    data = await getRfi(user, id);
  } catch (e) {
    if (e instanceof ApiError) notFound();
    throw e;
  }
  const { rfi, audit, family } = data;

  // Context strip: the layer below over this RFI's range, padded a little either side.
  const pad = Math.max(100, Math.round((rfi.toM - rfi.fromM) * 0.2));
  const view = { from: Math.max(0, rfi.fromM - pad), to: Math.min(20000, rfi.toM + pad) };
  const lower = await prisma.layer.findFirst({ where: { order: { lt: rfi.layer.order } }, orderBy: { order: "desc" } });
  const lowerRfis = lower ? await prisma.rfi.findMany({ where: { packageId: rfi.packageId, layerId: lower.id } }) : [];
  const lowerApproved = intersectRanges(view, lowerRfis.map(approvedRangeOf).filter(Boolean));
  const lowerOpen = intersectRanges(view, lowerRfis.filter(isOpen).map((r) => ({ from: r.fromM, to: r.toM })));
  const own = { from: rfi.fromM, to: rfi.toM };
  const ownApproved = approvedRangeOf(rfi);
  const ownSegments = ownApproved
    ? [{ ...ownApproved, tone: "approved" }, ...subtractRanges(own, [ownApproved]).map((r) => ({ ...r, tone: "missing" }))]
    : [{ ...own, tone: rfi.status === "REJECTED" ? "missing" : rfi.status === "APPROVED" ? "approved" : rfi.status === "DRAFT" ? "selected" : "pending" }];

  const steps = [
    ["Draft", rfi.createdAt],
    ["Submitted", rfi.submittedAt],
    ["Scheduled", rfi.scheduledFor],
    ["Inspected", rfi.inspectedAt],
    [rfi.decidedAt ? { APPROVED: "Approved", REJECTED: "Rejected", PARTLY_APPROVED: "Partly approved" }[rfi.status] : "Decision", rfi.decidedAt],
  ];
  const reached = ["DRAFT", "SUBMITTED", "SCHEDULED", "INSPECTED"].indexOf(rfi.status);
  const stepIdx = reached === -1 ? 4 : reached;

  return (
    <>
      <Link href="/rfis" className="inline-flex items-center gap-1 text-[12.5px] text-ink-2 hover:text-primary mb-3">
        <ChevronLeft className="w-4 h-4" /> RFI list
      </Link>

      <div className="bg-surface border border-line rounded p-5 mb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="mono text-[20px] font-semibold tracking-tight">{rfi.number}</h1>
              <StatusPill status={rfi.status} />
              {rfi.supersededBy && (
                <Link href={`/rfis/${family.find((f) => f.number === rfi.supersededBy)?.id}`} className="text-[12px] text-primary hover:underline">
                  Resubmitted as {rfi.supersededBy} →
                </Link>
              )}
            </div>
            <dl className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-x-8 gap-y-2 text-[12.5px]">
              {[
                ["Layer", rfi.layer.name],
                ["Chainage", <span key="c" className="mono">{rfi.from} – {rfi.to}</span>],
                ["Length", <span key="l" className="mono">{fmtLength(rfi.lengthM)}</span>],
                ["Contractor", rfi.contractor.company],
                ["Engineer", rfi.engineer?.name ?? "Unassigned"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-ink-3 text-[11.5px]">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <RfiActions
            rfi={{
              id: rfi.id,
              number: rfi.number,
              status: rfi.status,
              version: rfi.version,
              fromM: rfi.fromM,
              toM: rfi.toM,
              contractorId: rfi.contractorId,
              engineerId: rfi.engineerId,
              supersededBy: rfi.supersededBy,
              baseNumber: rfi.baseNumber,
              nextRevision: Math.max(...family.map((f) => f.revision)) + 1,
            }}
            user={{ id: user.id, role: user.role }}
          />
        </div>

        {/* Stepper */}
        <ol className="mt-6 grid grid-cols-5">
          {steps.map(([label, at], i) => {
            const done = i <= stepIdx;
            const bad = i === 4 && rfi.status === "REJECTED";
            return (
              <li key={i} className="relative">
                <div className={`h-1 mr-1 rounded-full ${done ? (bad ? "bg-rejected-seg" : i === 4 && rfi.status === "PARTLY_APPROVED" ? "bg-partly-seg" : "bg-primary") : "bg-surface-high"}`} />
                <p className={`mt-2 text-[12px] font-medium ${done ? "text-ink" : "text-ink-3"}`}>{label}</p>
                <p className="text-[11px] text-ink-3 mono">{at && done ? fmtDateTime(at) : "—"}</p>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <Card title="Position on the chainage" subtitle={lower ? `This RFI against ${lower.name} below it` : "Bottom layer — no layer below"}>
            <div className="space-y-3">
              {lower && (
                <div className="grid grid-cols-[90px_1fr] items-center gap-3">
                  <span className="text-[12px] text-ink-2">{lower.name}</span>
                  <RangeBar
                    from={view.from}
                    to={view.to}
                    ticks={false}
                    segments={[...lowerOpen.map((r) => ({ ...r, tone: "pending" })), ...lowerApproved.map((r) => ({ ...r, tone: "approved" }))]}
                  />
                </div>
              )}
              <div className="grid grid-cols-[90px_1fr] items-start gap-3">
                <span className="text-[12px] font-semibold pt-0.5">{rfi.layer.name}</span>
                <RangeBar from={view.from} to={view.to} segments={ownSegments} />
              </div>
            </div>
            {rfi.approvedRange && (
              <p className="mt-3 text-[12.5px] text-ink-2">
                Approved <span className="mono font-medium text-approved">{rfi.approvedRange}</span>; the rest was split into a new revision.
              </p>
            )}
          </Card>

          <Card title="Details">
            <p className="text-[13px] whitespace-pre-wrap">{rfi.description || <span className="text-ink-3">No description.</span>}</p>
            {rfi.decisionNote && (
              <div className={`mt-4 rounded border p-3 text-[12.5px] ${rfi.status === "APPROVED" ? "border-approved/30 bg-approved-bg/40" : "border-rejected/30 bg-[#fef2f2]"}`}>
                <p className="font-semibold mb-0.5">Engineer&apos;s remarks</p>
                <p>{rfi.decisionNote}</p>
              </div>
            )}
            {rfi.parent && (
              <p className="mt-3 text-[12.5px] text-ink-2">
                Revision of{" "}
                <Link href={`/rfis/${rfi.parent.id}`} className="mono text-primary hover:underline">
                  {rfi.parent.number}
                </Link>
              </p>
            )}
          </Card>

          <Card title="Revision history" bodyClass="p-0">
            <ul>
              {family.map((f) => (
                <li key={f.id} className={`flex items-center justify-between gap-3 px-4 py-2.5 border-b border-line last:border-0 ${f.id === rfi.id ? "bg-primary-container/50" : ""}`}>
                  <Link href={`/rfis/${f.id}`} className="mono text-[12.5px] font-medium text-primary hover:underline">
                    {f.number}
                    {f.revision === 0 && <span className="text-ink-3 font-normal"> (R0)</span>}
                  </Link>
                  <span className="mono text-[12px] text-ink-2">{f.range}</span>
                  <StatusPill status={f.status} />
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <Card title="Audit trail" subtitle="Append-only. Every change with who, what, old and new value.">
          <AuditTimeline entries={audit.map((a) => ({ ...a, at: fmtDateTime(a.createdAt) }))} />
        </Card>
      </div>
    </>
  );
}
