import { useEffect, useState } from "react";
import * as api from "../../api/client";
import { useAppState } from "../../context/AppState";
import type { Connection, ConnectionSchema, DataDictionary } from "../../types/connection";
import { Button } from "../ui/button";
import { Tabs, TabsList, TabsTrigger } from "../ui/tabs";
import { DictionaryTab } from "./DictionaryTab";
import { OverviewTab } from "./OverviewTab";
import { SchemaTab } from "./SchemaTab";

type Tab = "schema" | "dictionary" | "overview";

interface SchemaResult {
  attempt: number;
  schema: ConnectionSchema | null;
  error: string | null;
}

/**
 * Everything for one database. Keyed by connection in DataView, so switching
 * databases resets the draft and reloads the schema.
 */
export function ConnectionWorkspace({ connection }: { connection: Connection }) {
  const { saveConnection, connBusy } = useAppState();
  const savedDictionary = connection.data_dictionary ?? {};
  const [draft, setDraft] = useState<DataDictionary>(savedDictionary);
  const [tab, setTab] = useState<Tab>("schema");
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<SchemaResult | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getConnectionSchema(connection.id)
      .then((schema) => {
        if (!cancelled) setLoaded({ attempt, schema, error: null });
      })
      .catch((err) => {
        if (!cancelled) setLoaded({ attempt, schema: null, error: String(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [connection.id, attempt]);

  // A result only counts for the attempt that produced it; a retry shows loading.
  const current = loaded?.attempt === attempt ? loaded : null;
  const loadingSchema = current === null;
  const schema = current?.schema ?? null;
  const schemaError = current?.error ?? null;

  const dirty = JSON.stringify(draft) !== JSON.stringify(savedDictionary);

  const save = async () => {
    await saveConnection(connection.id, draft);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-foreground">{connection.name}</h2>
          <p className="text-xs text-muted-foreground">
            {connection.database_name} · {connection.host}:{connection.port}
          </p>
        </div>
        <SaveBar
          dirty={dirty}
          busy={connBusy}
          justSaved={justSaved}
          onSave={save}
          onDiscard={() => setDraft(savedDictionary)}
        />
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList>
          <TabsTrigger value="schema">Schema</TabsTrigger>
          <TabsTrigger value="dictionary">Dictionary</TabsTrigger>
          <TabsTrigger value="overview">Overview</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "schema" && (
        <SchemaTab
          connectionId={connection.id}
          schema={schema}
          loading={loadingSchema}
          error={schemaError}
          onRetry={() => setAttempt((a) => a + 1)}
        />
      )}
      {tab === "dictionary" && (
        <DictionaryTab
          schema={schema}
          loading={loadingSchema}
          error={schemaError}
          onRetry={() => setAttempt((a) => a + 1)}
          draft={draft}
          onChange={setDraft}
        />
      )}
      {tab === "overview" && (
        <OverviewTab connection={connection} schema={schema} dictionary={draft} />
      )}
    </div>
  );
}

function SaveBar({
  dirty,
  busy,
  justSaved,
  onSave,
  onDiscard,
}: {
  dirty: boolean;
  busy: boolean;
  justSaved: boolean;
  onSave: () => void;
  onDiscard: () => void;
}) {
  if (busy) return <span className="text-xs text-muted-foreground">Saving…</span>;
  if (dirty) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-foreground">Unsaved changes</span>
        <Button type="button" variant="secondary" size="sm" onClick={onDiscard}>
          Discard
        </Button>
        <Button type="button" size="sm" onClick={onSave}>
          Save
        </Button>
      </div>
    );
  }
  return (
    <span className="text-xs text-muted-foreground">
      {justSaved ? "Saved" : "All changes saved"}
    </span>
  );
}
