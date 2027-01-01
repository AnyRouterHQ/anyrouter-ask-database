// Runs one query in its own process, so a runaway query can be killed on timeout.
import { DatabaseSync } from "node:sqlite"

const [file, query, limit] = process.argv.slice(2)
const db = new DatabaseSync(file, { readOnly: true })
const statement = db.prepare(query)
const columns = statement.columns().map((column) => column.name)
statement.setReturnArrays(true)
const rows = []
for (const row of statement.iterate()) {
  rows.push(row)
  if (rows.length > Number(limit)) break
}
process.stdout.write(JSON.stringify({ columns, rows }, (_, value) => (typeof value === "bigint" ? String(value) : value)))
