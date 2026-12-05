import type { ReactNode } from "react";
import { tableEntry } from "../../lib/dictionary";
import type { ConnectionSchema, DataDictionary } from "../../types/connection";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";

export function DictionaryEditor({
  schema,
  dictionary,
  onTableComment,
  onColumnMeaning,
  onRelations,
  onMetrics,
  saveButton,
}: {
  schema: ConnectionSchema | null;
  dictionary: DataDictionary;
  onTableComment: (table: string, comment: string) => void;
  onColumnMeaning: (table: string, column: string, meaning: string) => void;
  onRelations: (text: string) => void;
  onMetrics: (text: string) => void;
  saveButton: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Data dictionary</h3>
        {saveButton}
      </div>

      {schema ? (
        <div className="space-y-4">
          {schema.tables.map((t) => {
            const entry = tableEntry(dictionary, t.name);
            return (
              <div key={t.name} className="rounded-lg border border-border p-3">
                <div className="mb-2 text-sm font-semibold text-foreground">{t.name}</div>
                <div className="mb-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {t.columns.map((col) => (
                    <div key={col.name} className="flex items-center gap-2">
                      <span className="w-40 shrink-0 truncate text-xs font-mono text-muted-foreground">
                        {col.name} <span className="text-muted-foreground">{col.type}</span>
                      </span>
                      <Input
                        value={entry.columns?.[col.name] ?? ""}
                        onChange={(e) => onColumnMeaning(t.name, col.name, e.target.value)}
                        placeholder="meaning…"
                        className="px-2 py-1 text-xs"
                      />
                    </div>
                  ))}
                </div>
                <Label>Table note</Label>
                <Input
                  value={entry.comment ?? ""}
                  onChange={(e) => onTableComment(t.name, e.target.value)}
                  placeholder="What this table holds…"
                  className="text-xs"
                />
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Load the schema first to edit the dictionary.</p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label>
            Relations (one per line, e.g. <code>orders.customer_id -&gt; customers.id</code>)
          </Label>
          <Textarea
            value={(dictionary.relations ?? []).join("\n")}
            onChange={(e) => onRelations(e.target.value)}
            rows={3}
            className="font-mono"
            placeholder="orders.customer_id -> customers.id"
          />
        </div>
        <div>
          <Label>Business metrics (one per line)</Label>
          <Textarea
            value={(dictionary.metrics ?? []).join("\n")}
            onChange={(e) => onMetrics(e.target.value)}
            rows={3}
            className="font-mono"
            placeholder="revenue = SUM(amount) WHERE status != 'refunded'"
          />
        </div>
      </div>
    </div>
  );
}
