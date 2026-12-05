import type { ConnectionSchema } from "../../types/connection";
import { TableCard } from "./TableCard";

export function SchemaSection({
  connectionId,
  schema,
}: {
  connectionId: number;
  schema: ConnectionSchema;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h3 className="mb-3 text-sm font-semibold text-foreground">
        Schema ({schema.tables.length} tables)
      </h3>
      {schema.foreign_keys.length > 0 && (
        <div className="mb-3 rounded-lg bg-muted p-2 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">Detected relations:</span>{" "}
          {schema.foreign_keys.join("   ")}
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {schema.tables.map((t) => (
          <TableCard key={t.name} connectionId={connectionId} table={t.name} columns={t.columns} />
        ))}
      </div>
    </div>
  );
}
