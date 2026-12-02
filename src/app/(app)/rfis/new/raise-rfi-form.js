"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertOctagon, CheckCircle2, Info } from "lucide-react";
import { formatChainage, parseChainage, subtractRanges } from "@/lib/domain/chainage";
import { fmtLength } from "@/lib/format";
import { Button, StatefulButton } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { RangeBar } from "@/components/rfi/range-bar";

const input =
  "mt-1 w-full h-9 px-3 rounded border border-line bg-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 text-[13px]";

export function RaiseRfiForm({ packages, defaultPackageId, layers }) {
  const router = useRouter();
  const toast = useToast();
  const [packageId, setPackageId] = useState(defaultPackageId ?? packages[0]?.id);
  const [layerId, setLayerId] = useState(layers[0]?.id);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [description, setDescription] = useState("");
  const [check, setCheck] = useState(null); // validation preview from the server
  const [state, setState] = useState({ submit: "idle", draft: "idle" });
  const [error, setError] = useState("");

  const pkg = packages.find((p) => p.id === Number(packageId));
  const layer = layers.find((l) => l.id === Number(layerId));
  const fromM = parseChainage(from);
  const toM = parseChainage(to);
  const rangeOk = fromM != null && toM != null && fromM < toM;
  const outOfPackage = rangeOk && pkg && (fromM < pkg.startM || toM > pkg.endM);

  // Debounced live check of the layer rule and overlap rule.
  useEffect(() => {
    if (!rangeOk || outOfPackage) {
      setCheck(null);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      const res = await fetch("/api/rfis/validate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ packageId: Number(packageId), layerId: Number(layerId), from: fromM, to: toM }),
        signal: ctrl.signal,
      }).catch(() => null);
      if (res?.ok) setCheck(await res.json());
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [packageId, layerId, fromM, toM, rangeOk, outOfPackage]);

  const preview = useMemo(() => {
    if (!rangeOk || !check) return null;
    const pad = Math.max(100, Math.round((toM - fromM) * 0.15));
    const view = { from: Math.max(pkg?.startM ?? 0, fromM - pad), to: Math.min(pkg?.endM ?? toM, toM + pad) };
    const covered = subtractRanges({ from: fromM, to: toM }, check.missing);
    return {
      view,
      segments: [
        ...covered.map((c) => ({ ...c, tone: "approved", label: `${check.lowerLayer} approved` })),
        ...check.missing.map((m) => ({ ...m, tone: "missing", label: `${check.lowerLayer} not approved` })),
      ],
      brackets: check.missing.map((m) => ({ ...m, label: m.to - m.from >= 150 ? `${formatChainage(m.from)}–${formatChainage(m.to)}` : "gap" })),
    };
  }, [check, rangeOk, fromM, toM, pkg]);

  async function save(submit) {
    const key = submit ? "submit" : "draft";
    setError("");
    setState((s) => ({ ...s, [key]: "loading" }));
    const res = await fetch("/api/rfis", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ packageId: Number(packageId), layerId: Number(layerId), from, to, description, submit }),
    });
    const data = await res.json();
    if (!res.ok) {
      setState((s) => ({ ...s, [key]: "idle" }));
      setError(data.error);
      if (data.missing) setCheck((c) => ({ ...(c ?? {}), ok: false, errors: data.errors, missing: data.missing, lowerLayer: c?.lowerLayer }));
      return;
    }
    setState((s) => ({ ...s, [key]: "success" }));
    toast(submit ? "RFI submitted for inspection" : "Draft saved", "success", data.number);
    setTimeout(() => router.push(`/rfis/${data.id}`), 500);
  }

  const blocked = check && !check.ok;

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
      <form onSubmit={(e) => (e.preventDefault(), save(true))} className="bg-surface border border-line rounded p-5 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-[12px] font-medium text-ink-2">Package</span>
            <select value={packageId} onChange={(e) => setPackageId(e.target.value)} className={input}>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[12px] font-medium text-ink-2">Layer</span>
            <select value={layerId} onChange={(e) => setLayerId(e.target.value)} className={input}>
              {layers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.order}. {l.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div>
          <div className="grid grid-cols-[1fr_1fr_auto] gap-4 items-end">
            <label className="block">
              <span className="text-[12px] font-medium text-ink-2">Chainage from</span>
              <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="10+000" className={`${input} mono`} aria-invalid={from && fromM == null} />
            </label>
            <label className="block">
              <span className="text-[12px] font-medium text-ink-2">Chainage to</span>
              <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="10+500" className={`${input} mono`} aria-invalid={to && toM == null} />
            </label>
            <div className="h-9 px-3 rounded bg-surface-low border border-line flex items-center text-[12.5px] text-ink-2 whitespace-nowrap">
              Length: <span className="mono font-semibold text-ink ml-1">{rangeOk ? fmtLength(toM - fromM) : "—"}</span>
            </div>
          </div>
          <p className="mt-1.5 text-[11.5px] text-ink-3">
            Format km+m, e.g. <span className="mono">12+300</span>. {pkg && <>Package runs {formatChainage(pkg.startM)} to {formatChainage(pkg.endM)}.</>}
            {((from && fromM == null) || (to && toM == null)) && <span className="text-rejected"> Use km+m format.</span>}
            {fromM != null && toM != null && fromM >= toM && <span className="text-rejected"> Start must be before end.</span>}
            {outOfPackage && <span className="text-rejected"> Outside this package.</span>}
          </p>
        </div>

        <AnimatePresence mode="wait">
          {blocked && preview && (
            <motion.div
              key="blocked"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded border border-rejected/40 bg-[#fef2f2] p-4"
              role="alert"
            >
              <div className="flex gap-2.5">
                <AlertOctagon className="w-[18px] h-[18px] text-rejected shrink-0 mt-px" />
                <div className="min-w-0 flex-1">
                  {check.errors.map((e) => (
                    <p key={e} className="text-[13px] font-semibold text-rejected">
                      {e}
                    </p>
                  ))}
                  <p className="text-[12px] text-ink-2 mt-0.5">The layer below must be approved over the whole range, and no other open RFI may overlap it.</p>
                  {check.missing.length > 0 && (
                    <div className="mt-3 bg-surface rounded border border-line p-3">
                      <p className="text-[11px] text-ink-3 mb-1">{check.lowerLayer} approval under this range</p>
                      <RangeBar from={preview.view.from} to={preview.view.to} segments={preview.segments} brackets={preview.brackets} />
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
          {check?.ok && (
            <motion.div key="ok" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded border border-approved/30 bg-approved-bg/50 px-4 py-3 flex gap-2.5 items-center">
              <CheckCircle2 className="w-[18px] h-[18px] text-approved" />
              <p className="text-[13px] text-approved font-medium">
                {check.lowerLayer ? `${check.lowerLayer} is approved over the whole range.` : `${layer?.name} is the bottom layer.`} Ready to submit.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        <label className="block">
          <span className="text-[12px] font-medium text-ink-2">Description</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            placeholder="Work completed, test results attached to site file, levels checked…"
            className="mt-1 w-full px-3 py-2 rounded border border-line bg-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 text-[13px] resize-y"
          />
        </label>

        {error && !blocked && <p className="text-[12.5px] text-rejected">{error}</p>}

        <div className="flex justify-end gap-2 pt-1 border-t border-line -mx-5 px-5 -mb-5 py-3 bg-surface-low rounded-b">
          <StatefulButton type="button" state={state.draft} onClick={() => save(false)} disabled={!rangeOk || outOfPackage}>
            Save as draft
          </StatefulButton>
          <StatefulButton type="submit" variant="primary" state={state.submit} disabled={!rangeOk || outOfPackage || blocked}>
            Submit for inspection
          </StatefulButton>
        </div>
      </form>

      <aside className="bg-surface border border-line rounded p-4 text-[12.5px] text-ink-2 space-y-3">
        <div className="flex items-center gap-2 text-ink font-semibold text-[13px]">
          <Info className="w-4 h-4 text-primary" /> How acceptance works
        </div>
        <ol className="space-y-2 list-decimal pl-4">
          <li>Layers go bottom to top: {layers.map((l) => l.code).join(" → ")}.</li>
          <li>The layer directly below must be approved on every metre of your range.</li>
          <li>Two open or approved RFIs for the same layer can&apos;t overlap. Touching ends is fine.</li>
          <li>Drafts aren&apos;t checked until you submit them.</li>
        </ol>
        <Button type="button" variant="ghost" size="sm" onClick={() => router.push("/strip")}>
          Open chainage strip →
        </Button>
      </aside>
    </div>
  );
}
