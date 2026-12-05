import { formatValue } from "../lib/charts/format";

export function TableWidget({ data }: { data: Record<string, unknown>[] }) {
  const columns = data.length ? Object.keys(data[0]) : [];
  return (
    <div className="h-full overflow-auto rounded-lg">
      <table className="w-full text-sm text-foreground">
        <thead className="sticky top-0 bg-muted text-left">
          <tr>
            {columns.map((col) => (
              <th
                key={col}
                className="border-b-2 px-3 py-2 font-semibold capitalize"
                style={{ borderColor: "var(--dashboard-accent)" }}
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i} className="odd:bg-muted">
              {columns.map((col) => (
                <td key={col} className="px-3 py-1.5">
                  {formatValue(row[col])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
