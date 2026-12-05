import { useState } from "react";
import { parseLines, tableEntry, withColumnMeaning, withTableComment } from "../../lib/dictionary";
import type { ConnectionSchema, DataDictionary, SchemaTable } from "../../types/connection";
import { Banner } from "../ui/banner";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { StatusMessage } from "./StatusMessage";

export function DictionaryTab({
  schema,
  loading,
  error,
  onRetry,
  draft,
  onChange,
}: {
  schema: ConnectionSchema | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  draft: DataDictionary;
  onChange: (next: DataDictionary) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);

  if (loading) return <StatusMessage>Loading schema…</StatusMessage>;
  if (error) {
    return (
      <div className="space-y-3">
        <Banner variant="error">The dictionary needs the schema. {error}</Banner>
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }
  if (!schema) return null;
  if (schema.tables.length === 0) {
    return <StatusMessage>This database has no tables to describe.</StatusMessage>;
  }

  const active = schema.tables.find((t) => t.name === selected) ?? schema.tables[0];

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Describe what each table and column means in your business. The agent reads these notes
        to write better SQL. Save when you are done.
      </p>

      <div className="grid gap-4 md:grid-cols-[240px_1fr]">
        <ul className="max-h-[60vh] space-y-0.5 overflow-y-auto rounded-xl border border-border bg-card p-2">
          {schema.tables.map((t) => (
            <li key={t.name}>
              <button
                type="button"
                onClick={() => setSelected(t.name)}
                className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs ${
                  t.name === active.name
                    ? "bg-accent text-accent-foreground"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                <span className="truncate">{t.name}</span>
                <span className="shrink-0 text-muted-foreground">
                  {describedCount(draft, t)}/{t.columns.length}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <TableNotes
          key={active.name}
          table={active}
          draft={draft}
          onChange={onChange}
        />
      </div>

      <GlobalNotes draft={draft} onChange={onChange} />
    </div>
  );
}

function describedCount(dict: DataDictionary, table: SchemaTable): number {
  const columns = tableEntry(dict, table.name).columns ?? {};
  return table.columns.filter((c) => (columns[c.name] ?? "").trim()).length;
}

function TableNotes({
  table,
  draft,
  onChange,
}: {
  table: SchemaTable;
  draft: DataDictionary;
  onChange: (next: DataDictionary) => void;
}) {
  const entry = tableEntry(draft, table.name);
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4">
      <div>
        <Label>What does “{table.name}” hold?</Label>
        <Input
          value={entry.comment ?? ""}
          onChange={(e) => onChange(withTableComment(draft, table.name, e.target.value))}
          placeholder="e.g. One row per clinic appointment"
          className="mt-1 text-xs"
        />
      </div>

      <div className="space-y-2">
        <Label>Columns</Label>
        {table.columns.map((col) => (
          <div key={col.name} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-center gap-2">
            <div className="min-w-0">
              <div className="truncate font-mono text-xs text-foreground">{col.name}</div>
              <div className="font-mono text-[10px] text-muted-foreground">{col.type}</div>
            </div>
            <Input
              value={entry.columns?.[col.name] ?? ""}
              onChange={(e) =>
                onChange(withColumnMeaning(draft, table.name, col.name, e.target.value))
              }
              placeholder="What it means…"
              className="text-xs"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function GlobalNotes({
  draft,
  onChange,
}: {
  draft: DataDictionary;
  onChange: (next: DataDictionary) => void;
}) {
  // Local text state: parsing on every keystroke would drop blank lines, so
  // Enter could never start a new line.
  const [relations, setRelations] = useState((draft.relations ?? []).join("\n"));
  const [metrics, setMetrics] = useState((draft.metrics ?? []).join("\n"));

  return (
    <div className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label>Relations</Label>
        <p className="text-xs text-muted-foreground">
          One per line, e.g. <code>orders.customer_id -&gt; customers.id</code>
        </p>
        <Textarea
          value={relations}
          onChange={(e) => {
            setRelations(e.target.value);
            onChange({ ...draft, relations: parseLines(e.target.value) });
          }}
          rows={4}
          className="font-mono text-xs"
          placeholder="orders.customer_id -> customers.id"
        />
      </div>
      <div className="space-y-1.5">
        <Label>Business metrics</Label>
        <p className="text-xs text-muted-foreground">
          One per line, e.g. <code>revenue = SUM(amount)</code>
        </p>
        <Textarea
          value={metrics}
          onChange={(e) => {
            setMetrics(e.target.value);
            onChange({ ...draft, metrics: parseLines(e.target.value) });
          }}
          rows={4}
          className="font-mono text-xs"
          placeholder="revenue = SUM(amount) WHERE status != 'refunded'"
        />
      </div>
    </div>
  );
}
