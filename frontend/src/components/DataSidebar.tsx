import { useState } from "react";
import { useAppState } from "../context/AppState";
import type { NewConnectionInput } from "../types/connection";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";

const EMPTY: NewConnectionInput = {
  name: "",
  db_type: "mysql",
  host: "",
  port: 3306,
  database_name: "",
  username: "",
  password: "",
};

export function DataSidebar() {
  const {
    connections,
    dataConnectionId,
    selectDataConnection,
    error,
  } = useAppState();
  const [showNew, setShowNew] = useState(false);

  return (
    <aside className="flex h-full w-72 flex-col border-r border-border bg-background">
      <div className="flex items-center justify-between px-3 py-2">
        <span className="text-xs uppercase tracking-wide text-muted-foreground">
          Databases
        </span>
        <Button
          type="button"
          size="sm"
          onClick={() => setShowNew((s) => !s)}
        >
          {showNew ? "Close" : "New"}
        </Button>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
        {error && <p className="text-xs text-destructive">{error}</p>}

        {showNew && (
          <div className="mb-2 rounded-xl border border-border bg-card p-3">
            <ConnectionForm onCreate={() => setShowNew(false)} />
          </div>
        )}

        {connections.length === 0 && !showNew && (
          <p className="text-sm text-muted-foreground">
            No databases yet. Add one to manage its schema and dictionary.
          </p>
        )}

        {connections.map((c) => (
          <Button
            key={c.id}
            type="button"
            variant="ghost"
            onClick={() => selectDataConnection(c.id)}
            className={`h-auto w-full justify-start rounded-lg border px-3 py-2 text-left ${
              c.id === dataConnectionId
                ? "border-border bg-card text-foreground"
                : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <span className="flex w-full flex-col items-start gap-0.5">
              <span className="font-semibold text-foreground">{c.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {c.host}:{c.port}/{c.database_name}
              </span>
            </span>
          </Button>
        ))}
      </div>
    </aside>
  );
}

function ConnectionForm({ onCreate }: { onCreate: () => void }) {
  const { addConnection, connBusy } = useAppState();
  const [form, setForm] = useState<NewConnectionInput>(EMPTY);
  const [formError, setFormError] = useState<string | null>(null);

  const set = (key: keyof NewConnectionInput, value: string | number) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async () => {
    setFormError(null);
    if (!form.name || !form.host || !form.database_name || !form.username) {
      setFormError("Name, host, database, and username are required.");
      return;
    }
    try {
      await addConnection(form);
      setForm(EMPTY);
      onCreate();
    } catch (err) {
      setFormError(String(err));
    }
  };

  return (
    <div className="space-y-2">
      <div>
        <Label>Name</Label>
        <Input
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          placeholder="sales-demo"
          className="px-2 py-1 text-xs"
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label>Host</Label>
          <Input
            value={form.host}
            onChange={(e) => set("host", e.target.value)}
            placeholder="127.0.0.1"
            className="px-2 py-1 text-xs"
          />
        </div>
        <div>
          <Label>Port</Label>
          <Input
            type="number"
            value={form.port}
            onChange={(e) => set("port", Number(e.target.value))}
            className="px-2 py-1 text-xs"
          />
        </div>
      </div>
      <div>
        <Label>Database</Label>
        <Input
          value={form.database_name}
          onChange={(e) => set("database_name", e.target.value)}
          placeholder="shop"
          className="px-2 py-1 text-xs"
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label>Username</Label>
          <Input
            value={form.username}
            onChange={(e) => set("username", e.target.value)}
            placeholder="reader"
            className="px-2 py-1 text-xs"
          />
        </div>
        <div>
          <Label>Password</Label>
          <Input
            type="password"
            value={form.password}
            onChange={(e) => set("password", e.target.value)}
            className="px-2 py-1 text-xs"
          />
        </div>
      </div>

      {formError && <p className="text-xs text-destructive">{formError}</p>}

      <Button
        type="button"
        onClick={submit}
        disabled={connBusy}
        className="w-full"
      >
        {connBusy ? "Adding…" : "Add connection"}
      </Button>
    </div>
  );
}
