import { useState } from "react";
import * as api from "../api/client";
import { useAppState } from "../context/AppState";
import type {
  Connection,
  ConnectionSchema,
  DataDictionary,
} from "../types/connection";

const inputClass =
  "w-full rounded-lg border border-border bg-surface-nested px-2.5 py-1.5 text-[13px] text-text-primary outline-none placeholder:text-text-faint focus:border-border-strong";

const labelClass = "mb-1 block text-xs text-text-muted";

export function DataView() {
  const { connections, dataConnectionId } = useAppState();
  const selected = connections.find((c) => c.id === dataConnectionId) ?? null;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
      <h1 className="text-lg font-bold tracking-tight text-text-primary">
        Data <span className="text-accent">Management</span>
      </h1>

      {selected ? (
        <ConnectionDetail key={selected.id} connection={selected} />
      ) : (
        <p className="text-sm text-text-muted">
          Select a database from the sidebar to manage its schema and
          dictionary.
        </p>
      )}
    </div>
  );
}

function ConnectionDetail({ connection }: { connection: Connection }) {
  const { saveConnection, connBusy } = useAppState();
  const [schema, setSchema] = useState<ConnectionSchema | null>(null);
  const [loading, setLoading] = useState(false);
  const [dictionary, setDictionary] = useState<DataDictionary>(
    connection.data_dictionary ?? {},
  );
  const [saved, setSaved] = useState(false);

  const loadSchema = async () => {
    setLoading(true);
    try {
      const result = await api.getConnectionSchema(connection.id);
      setSchema(result);
    } catch (err) {
      setSaved(false);
      // surface via parent's error is handled elsewhere; keep simple
      window.alert(String(err));
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    await saveConnection(connection.id, dictionary);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const tbl = (name: string) => dictionary.tables?.[name] ?? {};
  const setComment = (name: string, comment: string) =>
    setDictionary((prev) => ({
      ...prev,
      tables: { ...prev.tables, [name]: { ...tbl(name), comment } },
    }));
  const setColumn = (name: string, col: string, meaning: string) =>
    setDictionary((prev) => ({
      ...prev,
      tables: {
        ...prev.tables,
        [name]: {
          ...tbl(name),
          columns: { ...(tbl(name).columns ?? {}), [col]: meaning },
        },
      },
    }));
  const setRelations = (text: string) =>
    setDictionary((prev) => ({
      ...prev,
      relations: text
        .split("\n")
        .map((r) => r.trim())
        .filter(Boolean),
    }));
  const setMetrics = (text: string) =>
    setDictionary((prev) => ({
      ...prev,
      metrics: text
        .split("\n")
        .map((m) => m.trim())
        .filter(Boolean),
    }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-text-primary">
            {connection.name}
          </h2>
          <p className="text-xs text-text-muted">
            {connection.host}:{connection.port}/{connection.database_name} ·{" "}
            {connection.username}
          </p>
        </div>
        <button
          type="button"
          onClick={loadSchema}
          disabled={loading}
          className="rounded-lg border border-border px-3 py-1.5 text-[13px] text-text-muted hover:bg-surface-hover disabled:opacity-50"
        >
          {loading ? "Loading…" : schema ? "Reload schema" : "Load schema"}
        </button>
      </div>

      {schema && (
        <div className="rounded-xl border border-border bg-surface-raised p-4">
          <h3 className="mb-3 text-sm font-semibold text-text-primary">
            Schema ({schema.tables.length} tables)
          </h3>
          {schema.foreign_keys.length > 0 && (
            <div className="mb-3 rounded-lg bg-surface-nested p-2 text-[12px] text-text-muted">
              <span className="font-semibold text-text-primary">
                Detected relations:
              </span>{" "}
              {schema.foreign_keys.join("   ")}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {schema.tables.map((t) => (
              <TableCard
                key={t.name}
                connectionId={connection.id}
                table={t.name}
                columns={t.columns}
              />
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-border bg-surface-raised p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-text-primary">
            Data dictionary
          </h3>
          <button
            type="button"
            onClick={save}
            disabled={connBusy}
            className="rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-accent-contrast hover:bg-accent-hover disabled:opacity-50"
          >
            {connBusy ? "Saving…" : saved ? "Saved" : "Save dictionary"}
          </button>
        </div>

        {schema ? (
          <div className="space-y-4">
            {schema.tables.map((t) => (
              <div key={t.name} className="rounded-lg border border-border p-3">
                <div className="mb-2 text-[13px] font-semibold text-text-primary">
                  {t.name}
                </div>
                <div className="mb-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {t.columns.map((col) => (
                    <div key={col.name} className="flex items-center gap-2">
                      <span className="w-40 shrink-0 truncate text-[12px] font-mono text-text-muted">
                        {col.name}{" "}
                        <span className="text-text-faint">{col.type}</span>
                      </span>
                      <input
                        value={tbl(t.name).columns?.[col.name] ?? ""}
                        onChange={(e) =>
                          setColumn(t.name, col.name, e.target.value)
                        }
                        placeholder="meaning…"
                        className="w-full rounded-lg border border-border bg-surface-nested px-2 py-1 text-[12px] text-text-primary outline-none focus:border-border-strong"
                      />
                    </div>
                  ))}
                </div>
                <label className="mb-1 block text-xs text-text-muted">
                  Table note
                </label>
                <input
                  value={tbl(t.name).comment ?? ""}
                  onChange={(e) => setComment(t.name, e.target.value)}
                  placeholder="What this table holds…"
                  className={`${inputClass} text-[12px]`}
                />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-text-muted">
            Load the schema first to edit the dictionary.
          </p>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>
              Relations (one per line, e.g. <code>orders.customer_id -&gt; customers.id</code>)
            </label>
            <textarea
              value={(dictionary.relations ?? []).join("\n")}
              onChange={(e) => setRelations(e.target.value)}
              rows={3}
              className={`${inputClass} resize-y font-mono`}
              placeholder="orders.customer_id -> customers.id"
            />
          </div>
          <div>
            <label className={labelClass}>Business metrics (one per line)</label>
            <textarea
              value={(dictionary.metrics ?? []).join("\n")}
              onChange={(e) => setMetrics(e.target.value)}
              rows={3}
              className={`${inputClass} resize-y font-mono`}
              placeholder="revenue = SUM(amount) WHERE status != 'refunded'"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function TableCard({
  connectionId,
  table,
  columns,
}: {
  connectionId: number;
  table: string;
  columns: { name: string; type: string }[];
}) {
  const [preview, setPreview] = useState<Record<string, unknown>[] | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadPreview = async () => {
    setLoading(true);
    try {
      const res = await api.getTablePreview(connectionId, table);
      setPreview(res.rows);
    } catch (err) {
      window.alert(String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-lg border border-border p-3">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[13px] font-semibold text-text-primary">{table}</span>
        <button
          type="button"
          onClick={() => {
            setOpen((o) => !o);
            if (!open && !preview) loadPreview();
          }}
          className="text-[12px] text-accent hover:underline"
        >
          {open ? "Hide" : `Preview 5 rows${preview ? " (loaded)" : ""}`}
        </button>
      </div>
      <div className="font-mono text-[11px] text-text-muted">
        {columns.map((c) => c.name).join(", ")}
      </div>
      {open && (
        <div className="mt-2">
          {loading ? (
            <p className="text-[12px] text-text-faint">Loading…</p>
          ) : preview ? (
            <PreviewTable rows={preview} />
          ) : (
            <p className="text-[12px] text-text-faint">No preview.</p>
          )}
        </div>
      )}
    </div>
  );
}

function PreviewTable({ rows }: { rows: Record<string, unknown>[] }) {
  if (rows.length === 0)
    return <p className="text-[12px] text-text-faint">(no rows)</p>;
  const keys = Object.keys(rows[0]);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[11px]">
        <thead>
          <tr className="border-b border-border">
            {keys.map((k) => (
              <th key={k} className="px-1.5 py-1 font-semibold text-text-muted">
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-border/50">
              {keys.map((k) => (
                <td key={k} className="px-1.5 py-0.5 text-text-primary">
                  {String(row[k] ?? "")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
