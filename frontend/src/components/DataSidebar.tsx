import { useState } from "react";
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

export function DataSidebar() {
  const {
    connections,
    dataConnectionId,
    selectDataConnection,
    error,
  } = useAppState();
  const [showNew, setShowNew] = useState(false);

  return (
    <aside className="flex h-full w-72 flex-col border-r border-border bg-surface">
      <div className="flex items-center justify-between px-3 py-2">
        <span className="text-xs uppercase tracking-wide text-text-muted">
          Databases
        </span>
        <button
          type="button"
          onClick={() => setShowNew((s) => !s)}
          className="rounded-lg bg-accent px-2 py-1 text-[12px] font-semibold text-accent-contrast transition hover:bg-accent-hover"
        >
          {showNew ? "Close" : "New"}
        </button>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
        {error && <p className="text-xs text-danger">{error}</p>}

        {showNew && (
          <div className="mb-2 rounded-xl border border-border bg-surface-raised p-3">
            <ConnectionForm onCreate={() => setShowNew(false)} />
          </div>
        )}

        {connections.length === 0 && !showNew && (
          <p className="text-[13px] text-text-muted">
            No databases yet. Add one to manage its schema and dictionary.
          </p>
        )}

        {connections.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => selectDataConnection(c.id)}
            className={`w-full rounded-lg border px-3 py-2 text-left text-[13px] transition ${
              c.id === dataConnectionId
                ? "border-border-strong bg-surface-raised text-text-primary"
                : "border-transparent text-text-muted hover:bg-surface-hover hover:text-text-primary"
            }`}
          >
            <div className="font-semibold text-text-primary">{c.name}</div>
            <div className="truncate text-[11px]">
              {c.host}:{c.port}/{c.database_name}
            </div>
          </button>
        ))}
      </div>
    </aside>
  );
}

function ConnectionForm({ onCreate }: { onCreate: () => void }) {
  const { addConnection, connBusy } = useAppState();
  const [form, setForm] = useState<NewConnectionInput>(EMPTY);
  const [formError, setFormError] = useState<string | null>(null);

  const set = (key: keyof NewConnectionInput, value: string | number) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async () => {
    setFormError(null);
    if (!form.name || !form.host || !form.database_name || !form.username) {
      setFormError("Name, host, database, and username are required.");
      return;
    }
    try {
      await addConnection(form);
      setForm(EMPTY);
      onCreate();
    } catch (err) {
      setFormError(String(err));
    }
  };

  const inputClass =
    "w-full rounded-lg border border-border bg-surface-nested px-2 py-1 text-[12px] text-text-primary outline-none placeholder:text-text-faint focus:border-border-strong";

  return (
    <div className="space-y-2">
      <div>
        <label className="mb-0.5 block text-[11px] text-text-muted">Name</label>
        <input
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          placeholder="sales-demo"
          className={inputClass}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-0.5 block text-[11px] text-text-muted">Host</label>
          <input
            value={form.host}
            onChange={(e) => set("host", e.target.value)}
            placeholder="127.0.0.1"
            className={inputClass}
          />
        </div>
        <div>
          <label className="mb-0.5 block text-[11px] text-text-muted">Port</label>
          <input
            type="number"
            value={form.port}
            onChange={(e) => set("port", Number(e.target.value))}
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <label className="mb-0.5 block text-[11px] text-text-muted">Database</label>
        <input
          value={form.database_name}
          onChange={(e) => set("database_name", e.target.value)}
          placeholder="shop"
          className={inputClass}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-0.5 block text-[11px] text-text-muted">Username</label>
          <input
            value={form.username}
            onChange={(e) => set("username", e.target.value)}
            placeholder="reader"
            className={inputClass}
          />
        </div>
        <div>
          <label className="mb-0.5 block text-[11px] text-text-muted">Password</label>
          <input
            type="password"
            value={form.password}
            onChange={(e) => set("password", e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      {formError && <p className="text-[11px] text-danger">{formError}</p>}

      <button
        type="button"
        onClick={submit}
        disabled={connBusy}
        className="w-full rounded-lg bg-accent px-3 py-1.5 text-[12px] font-semibold text-accent-contrast hover:bg-accent-hover disabled:opacity-50"
      >
        {connBusy ? "Adding…" : "Add connection"}
      </button>
    </div>
  );
}
