import { execFile } from "node:child_process"
import { DatabaseSync } from "node:sqlite"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

export const MAX_ROWS = 100
const TIMEOUT_MS = 10_000
const runner = fileURLToPath(new URL("./sqlite-runner.mjs", import.meta.url))
const result = (columns, rows) => ({ columns, rows: rows.slice(0, MAX_ROWS), truncated: rows.length > MAX_ROWS })

export function sqlite(file) {
  return {
    dialect: "SQLite",
    async schema() {
      const db = new DatabaseSync(file, { readOnly: true })
      const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type IN ('table','view') AND sql IS NOT NULL").all()
      db.close()
      return schema.map((row) => row.sql).join(";\n")
    },
    async run(query) {
      try {
        const { stdout } = await promisify(execFile)(process.execPath, ["--no-warnings", runner, file, query, String(MAX_ROWS)], { timeout: TIMEOUT_MS, maxBuffer: 5_000_000 })
        const data = JSON.parse(stdout)
        return result(data.columns, data.rows)
      } catch (error) {
        throw new Error(error.killed ? "the query took too long" : (error.stderr?.match(/Error: (.*)/)?.[1] ?? error.message))
      }
    },
  }
}

export async function postgres(url) {
  const { default: pg } = await import("pg")
  const pool = new pg.Pool({ connectionString: url, max: 3, statement_timeout: TIMEOUT_MS })
  return {
    dialect: "PostgreSQL",
    async schema() {
      const { rows } = await pool.query(
        "SELECT table_schema, table_name, string_agg(column_name || ' ' || data_type, ', ' ORDER BY ordinal_position) AS columns FROM information_schema.columns WHERE table_schema NOT IN ('pg_catalog','information_schema') GROUP BY 1, 2",
      )
      return rows.map((t) => `${t.table_schema}.${t.table_name}(${t.columns})`).join("\n")
    },
    async run(query) {
      const client = await pool.connect()
      try {
        await client.query("BEGIN READ ONLY")
        // The extended protocol refuses more than one statement.
        const data = await client.query({ text: `SELECT * FROM (${query}\n) AS q LIMIT ${MAX_ROWS + 1}`, rowMode: "array", queryMode: "extended" })
        return result(data.fields.map((field) => field.name), data.rows)
      } finally {
        await client.query("ROLLBACK").catch(() => {})
        client.release()
      }
    },
  }
}

export const connect = (env = process.env) => (env.DATABASE_URL ? postgres(env.DATABASE_URL) : sqlite(env.SQLITE_FILE || "data/sample.db"))
