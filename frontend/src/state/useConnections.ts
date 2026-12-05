import { useCallback, useState } from "react";
import * as api from "../api/client";
import type { Connection, DataDictionary, NewConnectionInput } from "../types/connection";

export function useConnections(setError: (message: string | null) => void) {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [dataConnectionId, setDataConnectionId] = useState<number | null>(null);
  const [connBusy, setConnBusy] = useState(false);

  const selectDataConnection = useCallback((id: number) => setDataConnectionId(id), []);

  const addConnection = useCallback(
    async (input: NewConnectionInput): Promise<Connection> => {
      setConnBusy(true);
      setError(null);
      try {
        const created = await api.createConnection(input);
        setConnections((prev) => [...prev, created]);
        return created;
      } finally {
        setConnBusy(false);
      }
    },
    [setError],
  );

  const testConnection = useCallback(
    async (id: number): Promise<boolean> => {
      setConnBusy(true);
      setError(null);
      try {
        await api.testConnection(id);
        return true;
      } catch (err) {
        setError(String(err));
        return false;
      } finally {
        setConnBusy(false);
      }
    },
    [setError],
  );

  const saveConnection = useCallback(
    async (id: number, data_dictionary: DataDictionary | null) => {
      setConnBusy(true);
      setError(null);
      try {
        const updated = await api.saveConnection(id, { data_dictionary });
        setConnections((prev) => prev.map((c) => (c.id === id ? updated : c)));
      } catch (err) {
        setError(String(err));
      } finally {
        setConnBusy(false);
      }
    },
    [setError],
  );

  return {
    connections,
    setConnections,
    dataConnectionId,
    selectDataConnection,
    connBusy,
    addConnection,
    testConnection,
    saveConnection,
  };
}
