import type { DataDictionary } from "../types/connection";

/** Split a multi-line textarea value into trimmed, non-empty lines. */
export function parseLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function tableEntry(dict: DataDictionary, table: string) {
  return dict.tables?.[table] ?? {};
}

export function withTableComment(
  dict: DataDictionary,
  table: string,
  comment: string,
): DataDictionary {
  return {
    ...dict,
    tables: { ...dict.tables, [table]: { ...tableEntry(dict, table), comment } },
  };
}

export function withColumnMeaning(
  dict: DataDictionary,
  table: string,
  column: string,
  meaning: string,
): DataDictionary {
  const current = tableEntry(dict, table);
  return {
    ...dict,
    tables: {
      ...dict.tables,
      [table]: {
        ...current,
        columns: { ...(current.columns ?? {}), [column]: meaning },
      },
    },
  };
}
