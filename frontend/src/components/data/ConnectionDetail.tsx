import { useState } from "react";
import * as api from "../../api/client";
import { useAppState } from "../../context/AppState";
import { withColumnMeaning, withTableComment, parseLines } from "../../lib/dictionary";
import type { Connection, ConnectionSchema, DataDictionary } from "../../types/connection";
import { Button } from "../ui/button";
import { DictionaryEditor } from "./DictionaryEditor";
import { SchemaSection } from "./SchemaSection";

export function ConnectionDetail({ connection }: { connection: Connection }) {
  const { saveConnection, connBusy } = useAppState();
  const [schema, setSchema] = useState<ConnectionSchema | null>(null);
  const [loading, setLoading] = useState(false);
  const [dictionary, setDictionary] = useState<DataDictionary>(connection.data_dictionary ?? {});
  const [saved, setSaved] = useState(false);

  const loadSchema = async () => {
    setLoading(true);
    try {
      setSchema(await api.getConnectionSchema(connection.id));
    } catch (err) {
      setSaved(false);
      window.alert(String(err));
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    await saveConnection(connection.id, dictionary);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-foreground">{connection.name}</h2>
          <p className="text-xs text-muted-foreground">
            {connection.host}:{connection.port}/{connection.database_name} · {connection.username}
          </p>
        </div>
        <Button type="button" variant="secondary" onClick={loadSchema} disabled={loading}>
          {loading ? "Loading…" : schema ? "Reload schema" : "Load schema"}
        </Button>
      </div>

      {schema && <SchemaSection connectionId={connection.id} schema={schema} />}

      <DictionaryEditor
        schema={schema}
        dictionary={dictionary}
        onTableComment={(table, comment) =>
          setDictionary((d) => withTableComment(d, table, comment))
        }
        onColumnMeaning={(table, column, meaning) =>
          setDictionary((d) => withColumnMeaning(d, table, column, meaning))
        }
        onRelations={(text) =>
          setDictionary((d) => ({ ...d, relations: parseLines(text) }))
        }
        onMetrics={(text) => setDictionary((d) => ({ ...d, metrics: parseLines(text) }))}
        saveButton={
          <Button type="button" onClick={save} disabled={connBusy}>
            {connBusy ? "Saving…" : saved ? "Saved" : "Save dictionary"}
          </Button>
        }
      />
    </div>
  );
}
