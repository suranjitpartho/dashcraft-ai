import { useState } from "react";
import * as api from "../../api/client";
import type { ConnectionSchema, SchemaTable } from "../../types/connection";
import { Banner } from "../ui/banner";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Tabs, TabsList, TabsTrigger } from "../ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { StatusMessage } from "./StatusMessage";

export function SchemaTab({
  connectionId,
  schema,
  loading,
  error,
  onRetry,
}: {
  connectionId: number;
  schema: ConnectionSchema | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  if (loading) return <StatusMessage>Loading schema…</StatusMessage>;
  if (error) {
    return (
      <div className="space-y-3">
        <Banner variant="error">Could not load the schema. {error}</Banner>
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }
  if (!schema) return null;
  if (schema.tables.length === 0) {
    return <StatusMessage>This database has no tables.</StatusMessage>;
  }

  const visible = schema.tables.filter((t) =>
    t.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const active = schema.tables.find((t) => t.name === selected) ?? schema.tables[0];

  return (
    <div className="grid gap-4 md:grid-cols-[240px_minmax(0,1fr)]">
      <div className="min-w-0 rounded-xl border border-border bg-card p-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tables…"
          className="text-xs"
        />
        <ul className="mt-2 max-h-[60vh] space-y-0.5 overflow-y-auto">
          {visible.map((t) => (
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
                <span className="shrink-0 text-muted-foreground">{t.columns.length}</span>
              </button>
            </li>
          ))}
          {visible.length === 0 && (
            <li className="px-2 py-1.5 text-xs text-muted-foreground">No tables match.</li>
          )}
        </ul>
      </div>

      <TableDetail key={active.name} connectionId={connectionId} table={active} />
    </div>
  );
}

type View = "columns" | "rows";

function TableDetail({ connectionId, table }: { connectionId: number; table: SchemaTable }) {
  const [view, setView] = useState<View>("columns");
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadPreview = async () => {
    setLoading(true);
    setPreviewError(null);
    try {
      setRows((await api.getTablePreview(connectionId, table.name)).rows);
    } catch (err) {
      setPreviewError(String(err));
    } finally {
      setLoading(false);
    }
  };

  const switchView = (next: View) => {
    setView(next);
    if (next === "rows" && rows === null && !loading) void loadPreview();
  };

  return (
    <div className="min-w-0 space-y-4 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-foreground">{table.name}</h3>
          <p className="text-xs text-muted-foreground">{table.columns.length} columns</p>
        </div>
        <Tabs value={view} onValueChange={(v) => switchView(v as View)}>
          <TabsList>
            <TabsTrigger value="columns">Column types</TabsTrigger>
            <TabsTrigger value="rows">Sample rows</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {view === "columns" && <ColumnTypes columns={table.columns} />}

      {view === "rows" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">First 5 rows</p>
            {rows && (
              <Button type="button" variant="ghost" size="sm" onClick={loadPreview} disabled={loading}>
                {loading ? "Loading…" : "Refresh"}
              </Button>
            )}
          </div>
          {loading && rows === null && <p className="text-xs text-muted-foreground">Loading…</p>}
          {previewError && <Banner variant="error">Preview failed. {previewError}</Banner>}
          {rows && <PreviewTable rows={rows} />}
        </div>
      )}
    </div>
  );
}

function ColumnTypes({ columns }: { columns: SchemaTable["columns"] }) {
  return (
    <div className="max-h-72 overflow-auto rounded-lg border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Column</TableHead>
            <TableHead>Type</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {columns.map((c) => (
            <TableRow key={c.name}>
              <TableCell className="font-mono text-xs">{c.name}</TableCell>
              <TableCell className="font-mono text-xs text-muted-foreground">{c.type}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function PreviewTable({ rows }: { rows: Record<string, unknown>[] }) {
  if (rows.length === 0) return <p className="text-xs text-muted-foreground">This table has no rows.</p>;
  const keys = Object.keys(rows[0]);
  return (
    <div className="max-h-72 max-w-full overflow-auto rounded-lg border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            {keys.map((k) => (
              <TableHead key={k} className="whitespace-nowrap text-xs">
                {k}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, i) => (
            <TableRow key={i}>
              {keys.map((k) => (
                <TableCell key={k} className="max-w-48 truncate text-xs">
                  {String(row[k] ?? "")}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
