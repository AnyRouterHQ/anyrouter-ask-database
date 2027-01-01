# Ask your database

> Ask in plain words, see the query and the result.

Type a question. The app has [AnyRouter](https://anyrouter.dev/?utm_source=github&utm_medium=readme&utm_campaign=anyrouter-ask-database) write one
read-only SQL query, runs it on PostgreSQL or SQLite, and shows the answer, the
query it used and the rows.

```
Which page got slower this week?
/checkout. (then the query and the result table)
```

## Run

Needs Node.js 22.16 or newer.

```bash
npm install
cp .env.example .env      # add your AnyRouter key
npm start                 # web page at http://localhost:3000
npm run ask -- "Which page got slower this week?"
```

With no database configured, it creates a made-up analytics database in
`data/sample.db`. Point it at yours with `DATABASE_URL` (PostgreSQL) or
`SQLITE_FILE`.

## Read-only, in layers

1. Only one `SELECT` or `WITH` statement is accepted.
2. SQLite is opened read-only. PostgreSQL runs inside `BEGIN READ ONLY` and is rolled back.
3. Queries stop after 10 seconds and return at most 100 rows.

**Give it a database user that can only read the tables you want to expose.**
A read-only transaction does not stop a privileged PostgreSQL user from calling
functions that read server files, and it does not hide any table.

## Limits

- Your schema, and the first rows of each result, are sent to the model provider that AnyRouter routes to. Do not point it at personal data unless you trust that provider.
- The model can write a query that runs but answers a different question. Read the query before you rely on the number.
- The server listens on your machine only and has no login.

## Model

The default is `z-ai/glm-4.6v-flash`, a free model on AnyRouter. Set `ANYROUTER_MODEL` to use another. Free models have daily limits and may keep what you send.

## Test

```bash
npm test
```

MIT license.
