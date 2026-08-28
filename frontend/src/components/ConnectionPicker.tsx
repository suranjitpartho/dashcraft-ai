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
  "w-full rounded-lg border border-border bg-surface-nested px-2.5 py-1.5 text-sm text-text-primary outline-none placeholder:text-text-faint focus:border-accent";

const labelClass = "mb-1 block text-xs text-text-muted";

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
          <span className={`block ${labelClass} uppercase tracking-wide`}>
            Database
          </span>
          <select
            value={activeConnectionId ?? ""}
            onChange={(e) => {
              setActiveConnectionId(Number(e.target.value));
              setTested("idle");
            }}
            disabled={!connections.length}
            className="w-full rounded-lg border border-border bg-surface-nested px-3 py-2 text-sm text-text-primary outline-none focus:border-accent disabled:opacity-50"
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
            className="mt-6 rounded-lg border border-border bg-surface-nested px-3 py-2 text-sm text-text-muted transition hover:border-accent hover:text-accent disabled:opacity-50"
            title="Test this connection"
          >
            Test
          </button>
        )}
      </div>

      {tested === "ok" && <p className="text-xs text-success">Connection OK.</p>}
      {tested === "fail" && (
        <p className="text-xs text-danger">Connection failed.</p>
      )}

      {!showForm && (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="w-full rounded-lg border border-dashed border-border px-3 py-2 text-sm text-text-muted transition hover:border-accent hover:text-accent"
        >
          + Add database
        </button>
      )}

      {showForm && (
        <form
          onSubmit={onSubmit}
          className="space-y-2 rounded-lg border border-border bg-surface-nested p-3"
        >
          <div>
            <label className={labelClass}>Name</label>
            <input
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. sales-demo"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelClass}>Host</label>
              <input
                value={form.host}
                onChange={(e) => set("host", e.target.value)}
                placeholder="127.0.0.1"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Port</label>
              <input
                type="number"
                value={form.port}
                onChange={(e) => set("port", e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>Database</label>
            <input
              value={form.database_name}
              onChange={(e) => set("database_name", e.target.value)}
              placeholder="shop"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelClass}>Username</label>
              <input
                value={form.username}
                onChange={(e) => set("username", e.target.value)}
                placeholder="reader"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Password</label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {formError && <p className="text-xs text-danger">{formError}</p>}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={connBusy}
              className="flex-1 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-contrast transition hover:bg-accent-hover disabled:opacity-50"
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
              className="rounded-lg border border-border px-3 py-2 text-sm text-text-muted hover:text-text-primary"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
