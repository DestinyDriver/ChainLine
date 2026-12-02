"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { formatChainage, parseChainage, subtractRanges } from "@/lib/domain/chainage";
import { fmtLength } from "@/lib/format";
import { Button, StatefulButton } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { RangeBar } from "@/components/rfi/range-bar";

const field = "mt-1 w-full h-9 px-3 rounded border border-line bg-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 text-[13px]";

function defaultSchedule() {
  const d = new Date(Date.now() + 24 * 3600_000);
  d.setMinutes(0, 0, 0);
  d.setHours(10);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function RfiActions({ rfi, user }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(null); // action key while loading / succeeded
  const [modal, setModal] = useState(null);
  const [conflict, setConflict] = useState(null);
  const [note, setNote] = useState("");
  const [when, setWhen] = useState(defaultSchedule);
  const [cut, setCut] = useState({ from: rfi.fromM, to: Math.round((rfi.fromM + (rfi.toM - rfi.fromM) * 0.6) / 10) * 10 });
  const [formError, setFormError] = useState("");

  const isEngineer = user.role === "ENGINEER" && (!rfi.engineerId || rfi.engineerId === user.id);
  const isOwner = user.role === "CONTRACTOR" && rfi.contractorId === user.id;

  async function act(action, payload = {}) {
    setBusy({ action, state: "loading" });
    setFormError("");
    const res = await fetch(`/api/rfis/${rfi.id}/actions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, version: rfi.version, ...payload }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBusy(null);
      if (data.conflict) {
        setModal(null);
        setConflict(data.error);
      } else if (modal) setFormError(data.error);
      else toast(data.error, "error");
      return;
    }
    setBusy({ action, state: "success" });
    setModal(null);
    const label = { submit: "Submitted", schedule: "Inspection scheduled", inspect: "Marked inspected", approve: "Approved", reject: "Rejected", partial: "Partly approved", resubmit: "Resubmitted" }[action];
    toast(`${label} · ${data.number}`, "success", data.revisions?.length ? `New revision ${data.revisions.join(", ")}` : undefined);
    if (action === "resubmit") router.push(`/rfis/${data.id}`);
    router.refresh();
    setTimeout(() => setBusy(null), 900);
  }

  const st = (a) => (busy?.action === a ? busy.state : "idle");
  const open = (m) => {
    setFormError("");
    setNote("");
    setModal(m);
  };

  const buttons = [];
  if (isOwner && rfi.status === "DRAFT")
    buttons.push(
      <StatefulButton key="submit" variant="primary" state={st("submit")} onClick={() => act("submit")}>
        Submit for inspection
      </StatefulButton>
    );
  if (isOwner && rfi.status === "REJECTED" && !rfi.supersededBy)
    buttons.push(
      <Button key="resubmit" variant="primary" onClick={() => open("resubmit")}>
        Resubmit as R{rfi.nextRevision}
      </Button>
    );
  if (isEngineer && rfi.status === "SUBMITTED")
    buttons.push(
      <Button key="schedule" variant="primary" onClick={() => open("schedule")}>
        Schedule inspection
      </Button>
    );
  if (isEngineer && rfi.status === "SCHEDULED")
    buttons.push(
      <StatefulButton key="inspect" variant="primary" state={st("inspect")} onClick={() => act("inspect")}>
        Mark inspected
      </StatefulButton>
    );
  if (isEngineer && rfi.status === "INSPECTED")
    buttons.push(
      <Button key="partial" onClick={() => open("partial")}>
        Approve partially
      </Button>,
      <Button key="reject" variant="danger" onClick={() => open("reject")}>
        Reject
      </Button>,
      <StatefulButton key="approve" variant="success" state={st("approve")} onClick={() => act("approve")}>
        Approve
      </StatefulButton>
    );

  const range = { from: rfi.fromM, to: rfi.toM };
  const rejectedParts = cut.from < cut.to ? subtractRanges(range, [cut]) : [];
  const partialOk = cut.from >= rfi.fromM && cut.to <= rfi.toM && cut.from < cut.to && rejectedParts.length > 0;

  return (
    <>
      {buttons.length > 0 && <div className="flex flex-wrap gap-2">{buttons}</div>}

      {/* Someone else acted first */}
      <Modal
        open={!!conflict}
        onClose={() => setConflict(null)}
        title="Action not applied"
        width={460}
        footer={
          <Button variant="primary" onClick={() => (setConflict(null), router.refresh())}>
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </Button>
        }
      >
        <div className="flex gap-3 rounded border border-inspection/30 bg-inspection-bg/60 p-3">
          <AlertTriangle className="w-5 h-5 text-inspection shrink-0" />
          <p className="text-[13px] text-ink">{conflict}</p>
        </div>
        <p className="text-[12px] text-ink-3 mt-3">Refresh to see the current state before doing anything else.</p>
      </Modal>

      <Modal
        open={modal === "schedule"}
        onClose={() => setModal(null)}
        title={`Schedule inspection · ${rfi.number}`}
        footer={
          <>
            <Button onClick={() => setModal(null)}>Cancel</Button>
            <StatefulButton variant="primary" state={st("schedule")} onClick={() => act("schedule", { scheduledFor: new Date(when).toISOString() })}>
              Schedule
            </StatefulButton>
          </>
        }
      >
        <label className="block">
          <span className="text-[12px] font-medium text-ink-2">Inspection date and time</span>
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={`${field} mono`} />
        </label>
        <p className="text-[12px] text-ink-3 mt-2">The RFI will be assigned to you.</p>
        {formError && <p className="text-[12.5px] text-rejected mt-2">{formError}</p>}
      </Modal>

      <Modal
        open={modal === "reject"}
        onClose={() => setModal(null)}
        title={`Reject · ${rfi.number}`}
        footer={
          <>
            <Button onClick={() => setModal(null)}>Cancel</Button>
            <StatefulButton variant="danger" state={st("reject")} disabled={!note.trim()} onClick={() => act("reject", { note })}>
              Reject RFI
            </StatefulButton>
          </>
        }
      >
        <label className="block">
          <span className="text-[12px] font-medium text-ink-2">Reason (required)</span>
          <textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full px-3 py-2 rounded border border-line text-[13px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/25" placeholder="e.g. Compaction below 97% MDD at 3 of 5 test points." />
        </label>
        {formError && <p className="text-[12.5px] text-rejected mt-2">{formError}</p>}
      </Modal>

      <Modal
        open={modal === "resubmit"}
        onClose={() => setModal(null)}
        title={`Resubmit as ${rfi.baseNumber}/R${rfi.nextRevision}`}
        footer={
          <>
            <Button onClick={() => setModal(null)}>Cancel</Button>
            <StatefulButton variant="primary" state={st("resubmit")} onClick={() => act("resubmit", { note })}>
              Resubmit
            </StatefulButton>
          </>
        }
      >
        <p className="text-[12.5px] text-ink-2 mb-3">
          A new revision is raised for <span className="mono">{formatChainage(rfi.fromM)} – {formatChainage(rfi.toM)}</span>. This rejected RFI stays in the history.
        </p>
        <label className="block">
          <span className="text-[12px] font-medium text-ink-2">What was corrected</span>
          <textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full px-3 py-2 rounded border border-line text-[13px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/25" placeholder="Re-compacted and re-tested; results attached." />
        </label>
        {formError && <p className="text-[12.5px] text-rejected mt-2">{formError}</p>}
      </Modal>

      <Modal
        open={modal === "partial"}
        onClose={() => setModal(null)}
        title={`Approve partially · ${rfi.number}`}
        width={600}
        footer={
          <>
            <Button onClick={() => setModal(null)}>Cancel</Button>
            <StatefulButton
              variant="primary"
              state={st("partial")}
              disabled={!partialOk || !note.trim()}
              onClick={() => act("partial", { approvedFrom: cut.from, approvedTo: cut.to, note })}
            >
              Approve {partialOk ? fmtLength(cut.to - cut.from) : ""}
            </StatefulButton>
          </>
        }
      >
        <p className="text-[12.5px] text-ink-2 mb-4">Pick the stretch you approve. The rest becomes a new revision for the contractor to correct.</p>
        <RangeBar
          from={rfi.fromM}
          to={rfi.toM}
          height={18}
          segments={[...(partialOk ? [{ ...cut, tone: "approved" }] : []), ...rejectedParts.map((r) => ({ ...r, tone: "missing" }))]}
        />
        <DualRange min={rfi.fromM} max={rfi.toM} value={cut} onChange={setCut} />
        <div className="grid grid-cols-2 gap-3 mt-3">
          {["from", "to"].map((k) => (
            <label key={k} className="block">
              <span className="text-[12px] font-medium text-ink-2">Approved {k}</span>
              <input
                className={`${field} mono`}
                defaultValue={formatChainage(cut[k])}
                key={cut[k]}
                onBlur={(e) => {
                  const m = parseChainage(e.target.value);
                  if (m != null) setCut((c) => ({ ...c, [k]: m }));
                }}
              />
            </label>
          ))}
        </div>
        {partialOk && (
          <div className="mt-3 rounded border border-line bg-surface-low p-3 text-[12.5px] space-y-1">
            <p>
              <span className="text-approved font-semibold">Approve</span> <span className="mono">{formatChainage(cut.from)} – {formatChainage(cut.to)}</span>
            </p>
            {rejectedParts.map((r, i) => (
              <p key={i}>
                <span className="text-rejected font-semibold">Reject</span> <span className="mono">{formatChainage(r.from)} – {formatChainage(r.to)}</span>
                <span className="text-ink-3"> → creates </span>
                <span className="mono">{rfi.baseNumber}/R{rfi.nextRevision + i}</span>
              </p>
            ))}
          </div>
        )}
        <label className="block mt-3">
          <span className="text-[12px] font-medium text-ink-2">Reason for the rejected part (required)</span>
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full px-3 py-2 rounded border border-line text-[13px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/25" />
        </label>
        {formError && <p className="text-[12.5px] text-rejected mt-2">{formError}</p>}
      </Modal>
    </>
  );
}

/** Two thumbs on one track, snapping to 10 m. */
function DualRange({ min, max, value, onChange }) {
  const cls =
    "absolute inset-0 w-full appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-surface [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:cursor-grab [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-surface [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-primary";
  return (
    <div className="relative h-5 -mt-[43px] mb-[30px]">
      <input aria-label="Approved from" type="range" min={min} max={max} step={10} value={value.from} className={cls} onChange={(e) => onChange({ ...value, from: Math.min(Number(e.target.value), value.to - 10) })} />
      <input aria-label="Approved to" type="range" min={min} max={max} step={10} value={value.to} className={cls} onChange={(e) => onChange({ ...value, to: Math.max(Number(e.target.value), value.from + 10) })} />
    </div>
  );
}
