import type { FilterType } from "../types/filter";

const NUMERIC_TYPES = [
  "tinyint", "smallint", "mediumint", "int", "integer", "bigint",
  "decimal", "numeric", "float", "double", "real", "year",
];

const DATE_TYPES = ["date", "datetime", "timestamp", "time"];

/** Map a column's SQL type to the slicer control best suited to it. */
export function inferFilterType(sqlType: string): FilterType {
  const t = sqlType.toLowerCase();
  if (DATE_TYPES.includes(t)) return "date";
  if (NUMERIC_TYPES.includes(t)) return "range";
  return "multi";
}
