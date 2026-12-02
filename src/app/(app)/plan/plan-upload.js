"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Papa from "papaparse";
import { Download } from "lucide-react";
import { checkPlanTotals, validatePlanRows } from "@/lib/domain/plan";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast";
import { FileUpload } from "@/components/fx/file-upload";
import { MultiStepLoader } from "@/components/fx/multi-step-loader";

const STEPS = ["Reading file", "Checking rows", "Replacing plan", "Recalculating dashboard"];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function PlanUpload({ pkg, layers, current }) {
  const router = useRouter();
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState(null);
  const [parseError, setParseError] = useState("");
  const [loader, setLoader] = useState({ open: false, step: 0, failed: false });

  const checked = useMemo(() => (rows ? validatePlanRows(rows, layers) : null), [rows, layers]);
  const bad = checked?.filter((r) => r.errors.length) ?? [];
  const totals = checked && !bad.length ? checkPlanTotals(checked, pkg.lengthKm) : [];
  const ready = checked && checked.length > 0 && !bad.length && !totals.length;

  function onFile(f) {
    setFile(f);
    setParseError("");
    Papa.parse(f, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_"),
      complete: (res) => {
        if (!res.data.length) setParseError("The file has no rows.");
        else if (!["month", "layer", "planned_km"].every((c) => res.meta.fields.includes(c))) setParseError("Header must be: month, layer, planned_km");
        else setRows(res.data);
      },
      error: (e) => setParseError(e.message),
    });
  }

  async function confirm() {
    setLoader({ open: true, step: 0, failed: false });
    await wait(350);
    setLoader((l) => ({ ...l, step: 1 }));
    await wait(350);
    setLoader((l) => ({ ...l, step: 2 }));
    const res = await fetch("/api/plans", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ packageId: pkg.id, rows }),
    });
    const data = await res.json();
    if (!res.ok) {
      setLoader((l) => ({ ...l, failed: true }));
      await wait(900);
      setLoader({ open: false, step: 0, failed: false });
      toast(data.error, "error");
      return;
    }
    setLoader((l) => ({ ...l, step: 3 }));
    router.refresh();
    await wait(500);
    setLoader({ open: false, step: 0, failed: false });
    toast(`Plan imported for ${pkg.code}`, "success", `${data.imported} rows`);
    setFile(null);
    setRows(null);
  }

  function downloadCurrent() {
    const csv = Papa.unparse(current.length ? current : [{ month: "2026-07", layer: "EMB", planned_km: 2.5 }]);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${pkg.code}-plan.csv` });
    a.click();
    URL.revokeObjectURL(url);
  }

  // Current plan pivot: months down, layers across.
  const months = [...new Set(current.map((c) => c.month))];

  return (
    <div className="space-y-5">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
        <FileUpload onFile={onFile} file={file} />
        <Card title="Format">
          <ul className="text-[12.5px] text-ink-2 space-y-1.5">
            <li>One row per layer per month.</li>
            <li>
              <span className="mono">month</span> as YYYY-MM.
            </li>
            <li>
              <span className="mono">layer</span> as code or name: {layers.map((l) => l.code).join(", ")}.
            </li>
            <li>
              <span className="mono">planned_km</span> is km in that month, not cumulative.
            </li>
          </ul>
          <Button size="sm" className="mt-3" onClick={downloadCurrent}>
            <Download className="w-3.5 h-3.5" /> Download current plan
          </Button>
        </Card>
      </div>

      {parseError && <p className="text-[12.5px] text-rejected">{parseError}</p>}

      {checked && (
        <Card
          title="Preview"
          subtitle={`${checked.length} rows · ${bad.length ? `${bad.length} with errors` : "all rows valid"}`}
          actions={
            <div className="flex gap-2">
              <Button size="sm" onClick={() => (setRows(null), setFile(null))}>
                Cancel
              </Button>
              <Button size="sm" variant="primary" disabled={!ready} onClick={confirm}>
                Confirm import
              </Button>
            </div>
          }
          bodyClass="p-0"
        >
          {totals.map((t) => (
            <p key={t} className="px-4 py-2 text-[12.5px] text-rejected border-b border-line bg-[#fef2f2]">
              {t}
            </p>
          ))}
          <div className="max-h-[360px] overflow-y-auto">
            <table className="w-full text-[12.5px]">
              <thead className="sticky top-0 bg-surface-low">
                <tr className="text-left text-[11.5px] text-ink-2 border-b border-line">
                  <th className="font-medium px-4 py-2 w-16">Line</th>
                  <th className="font-medium px-3 py-2">Month</th>
                  <th className="font-medium px-3 py-2">Layer</th>
                  <th className="font-medium px-3 py-2">Planned km</th>
                  <th className="font-medium px-4 py-2">Check</th>
                </tr>
              </thead>
              <tbody>
                {checked.map((r) => (
                  <tr key={r.line} className={`border-b border-line last:border-0 ${r.errors.length ? "bg-[#fef2f2]" : ""}`}>
                    <td className="px-4 py-1.5 mono text-ink-3">{r.line}</td>
                    <td className="px-3 py-1.5 mono">{r.monthText}</td>
                    <td className="px-3 py-1.5">{r.layerText}</td>
                    <td className="px-3 py-1.5 mono">{r.kmText}</td>
                    <td className={`px-4 py-1.5 ${r.errors.length ? "text-rejected" : "text-approved"}`}>{r.errors.length ? r.errors.join("; ") : "OK"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card title="Current plan" subtitle="km planned per month" bodyClass="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead className="bg-surface-low">
              <tr className="text-left text-[11.5px] text-ink-2 border-b border-line">
                <th className="font-medium px-4 py-2">Month</th>
                {layers.map((l) => (
                  <th key={l.id} className="font-medium px-3 py-2 text-right">
                    {l.code}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m} className="border-b border-line last:border-0">
                  <td className="px-4 py-1.5 mono">{m}</td>
                  {layers.map((l) => {
                    const v = current.find((c) => c.month === m && c.layer === l.code)?.planned_km;
                    return (
                      <td key={l.id} className="px-3 py-1.5 mono text-right text-ink-2">
                        {v != null ? v.toFixed(2) : "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <MultiStepLoader open={loader.open} steps={STEPS} current={loader.step} failed={loader.failed} />
    </div>
  );
}
