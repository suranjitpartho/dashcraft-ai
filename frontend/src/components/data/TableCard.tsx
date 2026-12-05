import { useState } from "react";
import * as api from "../../api/client";
import { Button } from "../ui/button";

export function TableCard({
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
      setPreview((await api.getTablePreview(connectionId, table)).rows);
    } catch (err) {
      window.alert(String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-lg border border-border p-3">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground">{table}</span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setOpen((o) => !o);
            if (!open && !preview) loadPreview();
          }}
          className="text-primary hover:underline"
        >
          {open ? "Hide" : `Preview 5 rows${preview ? " (loaded)" : ""}`}
        </Button>
      </div>
      <div className="font-mono text-xs text-muted-foreground">
        {columns.map((c) => c.name).join(", ")}
      </div>
      {open && (
        <div className="mt-2">
          {loading ? (
            <p className="text-xs text-muted-foreground">Loading…</p>
          ) : preview ? (
            <PreviewTable rows={preview} />
          ) : (
            <p className="text-xs text-muted-foreground">No preview.</p>
          )}
        </div>
      )}
    </div>
  );
}

function PreviewTable({ rows }: { rows: Record<string, unknown>[] }) {
  if (rows.length === 0) return <p className="text-xs text-muted-foreground">(no rows)</p>;
  const keys = Object.keys(rows[0]);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-border">
            {keys.map((k) => (
              <th key={k} className="px-1.5 py-1 font-semibold text-muted-foreground">
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-border/50">
              {keys.map((k) => (
                <td key={k} className="px-1.5 py-0.5 text-foreground">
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
