export interface Connection {
  id: number;
  name: string;
  db_type: string;
  host: string;
  port: number;
  database_name: string;
  username: string;
  data_dictionary?: DataDictionary | null;
}

export interface NewConnectionInput {
  name: string;
  db_type: string;
  host: string;
  port: number;
  database_name: string;
  username: string;
  password: string;
}

export interface DataDictionary {
  tables?: Record<
    string,
    {
      comment?: string;
      columns?: Record<string, string>;
    }
  >;
  relations?: string[];
  metrics?: string[];
}

export interface SchemaColumn {
  name: string;
  type: string;
}

export interface SchemaTable {
  name: string;
  columns: SchemaColumn[];
}

export interface ConnectionSchema {
  tables: SchemaTable[];
  foreign_keys: string[];
}
