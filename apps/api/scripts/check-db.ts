import pg from "pg";

const client = new pg.Client({ host: "127.0.0.1", port: 5433, user: "postgres", password: "postgres", database: "kestrel", connectionTimeoutMillis: 5000 });
client
  .connect()
  .then(() => client.query("select current_database(), current_user, version()"))
  .then((r) => console.log("DB OK", r.rows[0]))
  .catch((e) => console.error("DB FAIL", e.message))
  .finally(() => client.end());