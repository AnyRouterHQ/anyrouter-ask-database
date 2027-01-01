import assert from "node:assert/strict"
import { mkdtemp } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { ask } from "../src/ask.mjs"
import { MAX_ROWS, sqlite } from "../src/db.mjs"
import { checkQuery } from "../src/guard.mjs"
import { seed } from "../src/seed.mjs"

const file = join(await mkdtemp(join(tmpdir(), "db-")), "sample.db")
seed(file)
const db = sqlite(file)

test("only one read-only statement passes", () => {
  assert.equal(checkQuery("select 1;"), "select 1")
  assert.ok(checkQuery("SELECT 'drop; delete' AS text"))
  for (const bad of ["delete from page_views", "select 1; drop table page_views", "WITH x AS (DELETE FROM t RETURNING *) SELECT * FROM x", "SELECT * INTO copy FROM t", "attach 'x' as y"]) {
    assert.throws(() => checkQuery(bad), bad)
  }
})

test("the connection itself refuses writes", async () => {
  await assert.rejects(db.run("DELETE FROM page_views"), /readonly|read-only/i)
})

test("large results are cut and runaway queries are bounded", async () => {
  const many = await db.run("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n) SELECT i FROM n")
  assert.equal(many.rows.length, MAX_ROWS)
  assert.equal(many.truncated, true)
})

test("shows the query and the result, and retries a bad query once", async (t) => {
  const replies = [
    '{"sql": "SELECT nope FROM page_views"}',
    '```json\n{"sql": "SELECT page, max(load_ms) AS ms FROM page_views GROUP BY page ORDER BY ms DESC LIMIT 1"}\n```',
    "/checkout got slower.",
  ]
  t.mock.method(globalThis, "fetch", async () => Response.json({ choices: [{ message: { content: replies.shift() } }] }))
  const out = await ask(db, "Which page got slower this week?", { apiKey: "k" })
  assert.equal(out.answer, "/checkout got slower.")
  assert.match(out.sql, /GROUP BY page/)
  assert.equal(out.rows[0][0], "/checkout")
})
