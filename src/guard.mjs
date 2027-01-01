/** Accept one read-only statement. The database connection is read-only too: this is the first lock, not the only one. */
export function checkQuery(sql) {
  const query = String(sql ?? "").trim().replace(/;\s*$/, "")
  const bare = query.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"|--[^\n]*|\/\*[\s\S]*?\*\//g, " ")
  if (!/^\s*(select|with)\b/i.test(bare)) throw new Error("only SELECT queries are allowed")
  if (bare.includes(";")) throw new Error("only one statement is allowed")
  const banned = bare.match(/\b(insert|update|delete|drop|alter|create|attach|detach|pragma|vacuum|truncate|grant|revoke|copy|merge|into)\b/i)
  if (banned) throw new Error(`"${banned[1]}" is not allowed in a read-only query`)
  return query
}
