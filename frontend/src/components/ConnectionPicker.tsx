import { useState, type FormEvent } from "react";
import { useAppState } from "../context/AppState";
import type { NewConnectionInput } from "../types/connection";

const EMPTY: NewConnectionInput = {
  name: "",
  db_type: "mysql",
  host: "",
  port: 3306,
  database_name: "",
  username: "",
  password: "",
};

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-indigo-500";

export function ConnectionPicker() {
  const { connections, activeConnectionId, setActiveConnectionId, addConnection, testConnection, connBusy } =
    useAppState();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<NewConnectionInput>(EMPTY);
  const [formError, setFormError] = useState<string | null>(null);
  const [tested, setTested] = useState<"idle" | "ok" | "fail" | "busy">("idle");

  const set = (key: keyof NewConnectionInput, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const onTest = async () => {
    if (activeConnectionId === null || connBusy) return;
    setTested("busy");
    const ok = await testConnection(activeConnectionId);
    setTested(ok ? "ok" : "fail");
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.name || !form.host || !form.database_name || !form.username) {
      setFormError("Name, host, database, and username are required.");
      return;
    }
    try {
      await addConnection(form);
      setForm(EMPTY);
      setShowForm(false);
      setTested("idle");
    } catch (err) {
      setFormError(String(err));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <label className="block flex-1">
          <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-400">
            Database
          </span>
          <select
            value={activeConnectionId ?? ""}
            onChange={(e) => {
              setActiveConnectionId(Number(e.target.value));
              setTested("idle");
            }}
            disabled={!connections.length}
            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500 disabled:opacity-50"
          >
            {connections.length === 0 && (
              <option value="">No databases yet</option>
            )}
            {connections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.database_name})
              </option>
            ))}
          </select>
        </label>
        {activeConnectionId !== null && (
          <button
            type="button"
            onClick={onTest}
            disabled={connBusy}
            className="mt-6 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-300 transition hover:border-indigo-500 hover:text-indigo-300 disabled:opacity-50"
            title="Test this connection"
          >
            Test
          </button>
        )}
      </div>

      {tested === "ok" && (
        <p className="text-xs text-emerald-400">Connection OK.</p>
      )}
      {tested === "fail" && (
        <p className="text-xs text-red-400">Connection failed.</p>
      )}

      {!showForm && (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="w-full rounded-lg border border-dashed border-slate-700 px-3 py-2 text-sm text-slate-400 transition hover:border-indigo-500 hover:text-indigo-300"
        >
          + Add database
        </button>
      )}

      {showForm && (
        <form onSubmit={onSubmit} className="space-y-2 rounded-lg border border-slate-800 bg-slate-900/60 p-3">
          <div>
            <label className="mb-1 block text-xs text-slate-400">Name</label>
            <input
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. sales-demo"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Host</label>
              <input
                value={form.host}
                onChange={(e) => set("host", e.target.value)}
                placeholder="127.0.0.1"
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Port</label>
              <input
                type="number"
                value={form.port}
                onChange={(e) => set("port", e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Database</label>
            <input
              value={form.database_name}
              onChange={(e) => set("database_name", e.target.value)}
              placeholder="shop"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Username</label>
              <input
                value={form.username}
                onChange={(e) => set("username", e.target.value)}
                placeholder="reader"
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Password</label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {formError && <p className="text-xs text-red-400">{formError}</p>}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={connBusy}
              className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {connBusy ? "Adding…" : "Add connection"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setForm(EMPTY);
                setFormError(null);
              }}
              className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:text-slate-100"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
