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
  "w-full rounded-lg border border-border bg-surface-nested px-2.5 py-1.5 text-[13px] text-text-primary outline-none placeholder:text-text-faint focus:border-border-strong";

const labelClass = "mb-1 block text-xs text-text-muted";

export function ConnectionForm() {
  const { addConnection, connBusy } = useAppState();
  const [form, setForm] = useState<NewConnectionInput>(EMPTY);
  const [formError, setFormError] = useState<string | null>(null);

  const set = (key: keyof NewConnectionInput, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.name || !form.host || !form.database_name || !form.username) {
      setFormError("Name, host, database, and username are required.");
      return;
    }
    try {
      const created = await addConnection(form);
      setForm(EMPTY);
      setFormError(null);
      return created;
    } catch (err) {
      setFormError(String(err));
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-2.5">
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

      <button
        type="submit"
        disabled={connBusy}
        className="w-full rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-accent-contrast transition hover:bg-accent-hover disabled:opacity-50"
      >
        {connBusy ? "Adding…" : "Add connection"}
      </button>
    </form>
  );
}
