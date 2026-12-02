"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Reorder } from "motion/react";
import { GripVertical, Pencil, Plus } from "lucide-react";
import { formatChainage } from "@/lib/domain/chainage";
import { Button, StatefulButton } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Card } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast";

const field = "mt-1 w-full h-9 px-3 rounded border border-line bg-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 text-[13px]";
const ROLE = { CONTRACTOR: "Contractor", ENGINEER: "Engineer", PM: "Project manager", ADMIN: "Admin" };

async function send(url, method, body) {
  const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

export function AdminPanels({ packages, layers, users, me }) {
  return (
    <div className="space-y-5">
      <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
        <PackagesPanel packages={packages} />
        <LayersPanel layers={layers} />
      </div>
      <UsersPanel users={users} packages={packages} me={me} />
    </div>
  );
}

function PackagesPanel({ packages }) {
  const router = useRouter();
  const toast = useToast();
  const [edit, setEdit] = useState(null);
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");

  async function save() {
    setState("loading");
    setError("");
    try {
      await send("/api/admin/packages", "POST", edit);
      setState("success");
      toast(`Package ${edit.code} saved`);
      setTimeout(() => (setEdit(null), setState("idle")), 400);
      router.refresh();
    } catch (e) {
      setState("idle");
      setError(e.message);
    }
  }

  return (
    <Card
      title="Packages"
      subtitle="Each package is one contract, usually 20 km"
      bodyClass="p-0"
      actions={
        <Button size="sm" onClick={() => setEdit({ code: "", name: "", contractor: "", start: "0+000", end: "20+000" })}>
          <Plus className="w-3.5 h-3.5" /> New package
        </Button>
      }
    >
      <table className="w-full text-[12.5px]">
        <thead className="bg-surface-low">
          <tr className="text-left text-[11.5px] text-ink-2 border-b border-line">
            <th className="font-medium px-4 py-2">Code</th>
            <th className="font-medium px-3 py-2">Name</th>
            <th className="font-medium px-3 py-2">Chainage</th>
            <th className="font-medium px-3 py-2">Contractor</th>
            <th className="font-medium px-3 py-2 text-right">RFIs</th>
            <th className="w-10" />
          </tr>
        </thead>
        <tbody>
          {packages.map((p) => (
            <tr key={p.id} className="border-b border-line last:border-0">
              <td className="px-4 py-2 mono font-medium">{p.code}</td>
              <td className="px-3 py-2">{p.name}</td>
              <td className="px-3 py-2 mono text-ink-2 whitespace-nowrap">
                {formatChainage(p.startM)} – {formatChainage(p.endM)}
              </td>
              <td className="px-3 py-2 text-ink-2">{p.contractor}</td>
              <td className="px-3 py-2 mono text-right">{p._count.rfis}</td>
              <td className="pr-3">
                <button
                  className="p-1.5 rounded hover:bg-surface-low text-ink-3"
                  aria-label={`Edit ${p.code}`}
                  onClick={() => setEdit({ id: p.id, code: p.code, name: p.name, contractor: p.contractor, start: formatChainage(p.startM), end: formatChainage(p.endM) })}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? `Edit ${edit.code}` : "New package"}
        footer={
          <>
            <Button onClick={() => setEdit(null)}>Cancel</Button>
            <StatefulButton variant="primary" state={state} onClick={save}>
              Save package
            </StatefulButton>
          </>
        }
      >
        {edit && (
          <div className="grid grid-cols-2 gap-3">
            {[
              ["code", "Code", "PKG-4", true],
              ["contractor", "Contractor", "Company name"],
              ["name", "Name", "NH-48 Section · Km 40–60"],
              ["start", "Start chainage", "0+000", true],
              ["end", "End chainage", "20+000", true],
            ].map(([k, label, ph, mono]) => (
              <label key={k} className={`block ${k === "name" ? "col-span-2" : ""}`}>
                <span className="text-[12px] font-medium text-ink-2">{label}</span>
                <input value={edit[k]} placeholder={ph} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} className={`${field} ${mono ? "mono" : ""}`} />
              </label>
            ))}
          </div>
        )}
        {error && <p className="text-[12.5px] text-rejected mt-3">{error}</p>}
      </Modal>
    </Card>
  );
}

function LayersPanel({ layers }) {
  const router = useRouter();
  const toast = useToast();
  const [items, setItems] = useState(layers); // bottom first
  const [state, setState] = useState("idle");
  const dirty = items.some((l, i) => l.id !== layers[i].id);

  async function save() {
    setState("loading");
    try {
      await send("/api/admin/layers", "PUT", { order: items.map((l) => l.id) });
      setState("success");
      toast("Layer order saved", "success", items.map((l) => l.code).join(" → "));
      router.refresh();
      setTimeout(() => setState("idle"), 900);
    } catch (e) {
      setState("idle");
      toast(e.message, "error");
    }
  }

  // Shown top-down like the road: the last item in `items` is the top layer.
  const topDown = [...items].reverse();
  return (
    <Card title="Layer order" subtitle="Drag to reorder · top of the road first">
      <Reorder.Group axis="y" values={topDown} onReorder={(v) => setItems([...v].reverse())} className="space-y-1.5">
        {topDown.map((l, i) => (
          <Reorder.Item
            key={l.id}
            value={l}
            className="flex items-center gap-3 h-9 px-2.5 rounded border border-line bg-surface cursor-grab active:cursor-grabbing active:shadow-[var(--shadow-float)]"
          >
            <GripVertical className="w-4 h-4 text-ink-3" />
            <span className="mono text-[11px] text-ink-3 w-4">{topDown.length - i}</span>
            <span className="text-[13px] font-medium flex-1">{l.name}</span>
            <span className="mono text-[11px] text-ink-3">{l.code}</span>
          </Reorder.Item>
        ))}
      </Reorder.Group>
      <p className="text-[11.5px] text-ink-3 mt-3">Each layer can only be requested where the layer listed below it is approved.</p>
      <div className="flex justify-end gap-2 mt-3">
        {dirty && (
          <Button size="sm" onClick={() => setItems(layers)}>
            Reset
          </Button>
        )}
        <StatefulButton size="sm" variant="primary" state={state} disabled={!dirty} onClick={save}>
          Save order
        </StatefulButton>
      </div>
    </Card>
  );
}

function UsersPanel({ users, packages, me }) {
  const router = useRouter();
  const toast = useToast();
  const [edit, setEdit] = useState(null);
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");

  async function save() {
    setState("loading");
    setError("");
    try {
      const { password, ...rest } = edit;
      await send("/api/admin/users", "POST", { ...rest, ...(password ? { password } : {}) });
      setState("success");
      toast(`${edit.name} saved`);
      setTimeout(() => (setEdit(null), setState("idle")), 400);
      router.refresh();
    } catch (e) {
      setState("idle");
      setError(e.message);
    }
  }

  const togglePkg = (id) =>
    setEdit((u) => ({ ...u, packageIds: u.packageIds.includes(id) ? u.packageIds.filter((x) => x !== id) : [...u.packageIds, id] }));

  return (
    <Card
      title="Users"
      subtitle="Contractors and engineers only see the packages they are assigned to"
      bodyClass="p-0"
      actions={
        <Button size="sm" onClick={() => setEdit({ name: "", email: "", role: "ENGINEER", company: "", packageIds: [], active: true, password: "" })}>
          <Plus className="w-3.5 h-3.5" /> New user
        </Button>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full text-[12.5px]">
          <thead className="bg-surface-low">
            <tr className="text-left text-[11.5px] text-ink-2 border-b border-line">
              <th className="font-medium px-4 py-2">Name</th>
              <th className="font-medium px-3 py-2">Email</th>
              <th className="font-medium px-3 py-2">Role</th>
              <th className="font-medium px-3 py-2">Company</th>
              <th className="font-medium px-3 py-2">Packages</th>
              <th className="font-medium px-3 py-2">Status</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-line last:border-0">
                <td className="px-4 py-2 font-medium whitespace-nowrap">{u.name}</td>
                <td className="px-3 py-2 text-ink-2">{u.email}</td>
                <td className="px-3 py-2">
                  <span className="inline-flex h-[22px] px-2 rounded-full bg-primary-container text-primary text-[11.5px] font-medium items-center whitespace-nowrap">{ROLE[u.role]}</span>
                </td>
                <td className="px-3 py-2 text-ink-2 whitespace-nowrap">{u.company ?? "—"}</td>
                <td className="px-3 py-2 mono text-[11.5px] text-ink-2">{u.role === "PM" || u.role === "ADMIN" ? "All" : u.packages.map((p) => p.code).join(", ") || "—"}</td>
                <td className="px-3 py-2">
                  <span className={`text-[12px] ${u.active ? "text-approved" : "text-ink-3"}`}>{u.active ? "Active" : "Inactive"}</span>
                </td>
                <td className="pr-3">
                  <button
                    className="p-1.5 rounded hover:bg-surface-low text-ink-3"
                    aria-label={`Edit ${u.name}`}
                    onClick={() => setEdit({ id: u.id, name: u.name, email: u.email, role: u.role, company: u.company ?? "", packageIds: u.packages.map((p) => p.id), active: u.active, password: "" })}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.id ? `Edit ${edit.name}` : "New user"}
        width={560}
        footer={
          <>
            <Button onClick={() => setEdit(null)}>Cancel</Button>
            <StatefulButton variant="primary" state={state} onClick={save}>
              Save user
            </StatefulButton>
          </>
        }
      >
        {edit && (
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[12px] font-medium text-ink-2">Name</span>
              <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} className={field} />
            </label>
            <label className="block">
              <span className="text-[12px] font-medium text-ink-2">Email</span>
              <input value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} className={field} />
            </label>
            <label className="block">
              <span className="text-[12px] font-medium text-ink-2">Role</span>
              <select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })} className={field} disabled={edit.id === me}>
                {Object.entries(ROLE).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[12px] font-medium text-ink-2">Company</span>
              <input value={edit.company} onChange={(e) => setEdit({ ...edit, company: e.target.value })} className={field} />
            </label>
            <label className="block col-span-2">
              <span className="text-[12px] font-medium text-ink-2">{edit.id ? "New password (leave blank to keep)" : "Password (min 8 characters)"}</span>
              <input type="password" value={edit.password} onChange={(e) => setEdit({ ...edit, password: e.target.value })} className={field} autoComplete="new-password" />
            </label>
            {(edit.role === "CONTRACTOR" || edit.role === "ENGINEER") && (
              <fieldset className="col-span-2">
                <legend className="text-[12px] font-medium text-ink-2 mb-1.5">Packages</legend>
                <div className="flex flex-wrap gap-1.5">
                  {packages.map((p) => {
                    const on = edit.packageIds.includes(p.id);
                    return (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => togglePkg(p.id)}
                        className={`h-7 px-2.5 rounded border text-[12px] mono ${on ? "border-primary bg-primary-container text-primary" : "border-line text-ink-2 hover:bg-surface-low"}`}
                      >
                        {p.code}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}
            <label className="col-span-2 flex items-center gap-2 text-[12.5px]">
              <input type="checkbox" checked={edit.active} disabled={edit.id === me} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} className="accent-[var(--color-primary)]" />
              Active (inactive users can&apos;t sign in)
            </label>
          </div>
        )}
        {error && <p className="text-[12.5px] text-rejected mt-3">{error}</p>}
      </Modal>
    </Card>
  );
}
