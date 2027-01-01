// A made-up web analytics database to try the app with. Dates are relative to today.
import { mkdirSync, rmSync } from "node:fs"
import { dirname } from "node:path"
import { DatabaseSync } from "node:sqlite"
import { pathToFileURL } from "node:url"

export function seed(file, today = new Date()) {
  mkdirSync(dirname(file), { recursive: true })
  rmSync(file, { force: true })
  const db = new DatabaseSync(file)
  db.exec("CREATE TABLE page_views (day TEXT, page TEXT, views INTEGER, load_ms INTEGER)")
  const insert = db.prepare("INSERT INTO page_views VALUES (?, ?, ?, ?)")
  for (let ago = 13; ago >= 0; ago -= 1) {
    const day = new Date(today - ago * 86_400_000).toISOString().slice(0, 10)
    insert.run(day, "/", 900 + ago * 7, 420 + (ago % 3) * 10)
    insert.run(day, "/pricing", 300 + ago * 3, 510 + (ago % 4) * 8)
    insert.run(day, "/checkout", 120 + ago, ago < 7 ? 1900 - ago * 20 : 640 + (ago % 3) * 12)
  }
  db.close()
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seed(process.argv[2] || "data/sample.db")
  console.log("Sample database written.")
}
