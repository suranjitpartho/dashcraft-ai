import type { Connection, ConnectionSchema, DataDictionary } from "../../types/connection";
import { tableEntry } from "../../lib/dictionary";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { StatusMessage } from "./StatusMessage";

export function OverviewTab({
  connection,
  schema,
  dictionary,
}: {
  connection: Connection;
  schema: ConnectionSchema | null;
  dictionary: DataDictionary;
}) {
  if (!schema) return <StatusMessage>Schema is still loading.</StatusMessage>;

  const columns = schema.tables.flatMap((t) => t.columns.map((c) => ({ table: t.name, column: c.name })));
  const described = columns.filter(
    ({ table, column }) => (tableEntry(dictionary, table).columns?.[column] ?? "").trim(),
  ).length;
  const coverage = columns.length ? Math.round((described / columns.length) * 100) : 0;

  const stats = [
    { label: "Tables", value: schema.tables.length },
    { label: "Columns", value: columns.length },
    { label: "Relations found", value: schema.foreign_keys.length },
    { label: "Columns described", value: `${coverage}%` },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <Card key={s.label} size="sm">
            <CardContent className="space-y-1">
              <div className="text-xs text-muted-foreground">{s.label}</div>
              <div className="text-xl font-bold text-foreground">{s.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card size="sm">
        <CardHeader>
          <CardTitle>Connection</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5 text-xs">
          <Row label="Type" value={connection.db_type} />
          <Row label="Host" value={`${connection.host}:${connection.port}`} />
          <Row label="Database" value={connection.database_name} />
          <Row label="User" value={connection.username} />
        </CardContent>
      </Card>

      <Card size="sm" className="md:col-span-2">
        <CardHeader>
          <CardTitle>Detected relations</CardTitle>
        </CardHeader>
        <CardContent>
          {schema.foreign_keys.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No foreign keys found. Add relations in the Dictionary tab.
            </p>
          ) : (
            <ul className="space-y-1 font-mono text-xs text-foreground">
              {schema.foreign_keys.map((fk) => (
                <li key={fk}>{fk}</li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="truncate text-foreground">{value}</span>
    </div>
  );
}
