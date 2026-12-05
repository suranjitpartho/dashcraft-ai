import { useAppState } from "../../context/AppState";
import { ConnectionDetail } from "./ConnectionDetail";

export function DataView() {
  const { connections, dataConnectionId } = useAppState();
  const selected = connections.find((c) => c.id === dataConnectionId) ?? null;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
      <h1 className="text-lg font-bold tracking-tight text-foreground">
        Data <span className="text-primary">Management</span>
      </h1>

      {selected ? (
        <ConnectionDetail key={selected.id} connection={selected} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Select a database from the sidebar to manage its schema and dictionary.
        </p>
      )}
    </div>
  );
}
