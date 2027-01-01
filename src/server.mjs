import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { createServer } from "node:http"
import { pathToFileURL } from "node:url"
import { ask } from "./ask.mjs"
import { connect } from "./db.mjs"
import { rateLimiter, readBody, send } from "./http.mjs"
import { seed } from "./seed.mjs"

const PUBLIC = new URL("../public/", import.meta.url)

export function createApp({ db, options }) {
  const allow = rateLimiter(20)
  return createServer(async (request, response) => {
    try {
      if (request.method === "GET" && request.url === "/") return send(response, 200, await readFile(new URL("index.html", PUBLIC)), "text/html; charset=utf-8")
      if (request.method === "GET" && request.url === "/page.css") return send(response, 200, await readFile(new URL("page.css", PUBLIC)), "text/css")
      if (request.method === "POST" && request.url === "/ask") {
        // The JSON content type forces a CORS preflight, so other websites cannot query your database.
        if (!request.headers["content-type"]?.startsWith("application/json")) return send(response, 415, { error: "send JSON" })
        if (!allow(request.socket.remoteAddress)) return send(response, 429, { error: "too many questions, try again in a minute" })
        const question = String(JSON.parse(await readBody(request)).question ?? "").trim().slice(0, 1000)
        if (!question) return send(response, 400, { error: "question is required" })
        return send(response, 200, await ask(db, question, options))
      }
      send(response, 404, { error: "not found" })
    } catch (error) {
      console.error(error.message)
      send(response, error.status ?? 500, { error: error.message, sql: error.sql })
    }
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.DATABASE_URL && !process.env.SQLITE_FILE && !existsSync("data/sample.db")) seed("data/sample.db")
  const db = await connect()
  const question = process.argv.slice(2).join(" ")
  if (question) {
    const out = await ask(db, question)
    console.log(out.answer)
    if (out.sql) {
      console.log(`\n${out.sql}\n`)
      console.table(out.rows.map((row) => Object.fromEntries(out.columns.map((name, i) => [name, row[i]]))))
    }
  } else {
    const port = Number(process.env.PORT || 3000)
    createApp({ db }).listen(port, process.env.HOST || "127.0.0.1", () => console.log(`${db.dialect} ready: http://localhost:${port}`))
  }
}
