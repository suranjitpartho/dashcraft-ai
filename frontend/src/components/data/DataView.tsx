import { useAppState } from "../../context/AppState";
import { ConnectionWorkspace } from "./ConnectionWorkspace";

export function DataView() {
  const { connections, dataConnectionId } = useAppState();
  const selected = connections.find((c) => c.id === dataConnectionId) ?? null;

  return (
    <div className="mx-auto flex h-full max-w-6xl flex-col gap-4 overflow-y-auto p-6">
      <h1 className="text-lg font-bold tracking-tight text-foreground">
        Data <span className="text-primary">Management</span>
      </h1>

      {selected ? (
        <ConnectionWorkspace key={selected.id} connection={selected} />
      ) : (
        <p className="text-sm text-muted-foreground">
          {connections.length === 0
            ? "No databases yet. Click New in the sidebar to add one."
            : "Choose a database from the list on the left to start."}
        </p>
      )}
    </div>
  );
}
