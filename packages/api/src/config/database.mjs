// Database layer: opens the connection the app uses and offers transactions.
// Only repositories write SQL. They receive the `sql` function made here.

import { connect as checkAndConnect, live, localDir } from "../../database.mjs";
import { openDatabase } from "../../store.mjs";

export { live, localDir };

/** Turns a connection into the `sql(query, params)` function that repositories use. It returns the rows. */
const sqlFor = (connection) => async (query, params = []) => (await connection.query(query, params)).rows;

/**
 * Makes `withTransaction(fn)`: everything `fn` does with the `sql` it receives is saved together, or
 * not at all when `fn` throws.
 *
 *   await withTransaction(async (sql) => { await sql("..."); await sql("..."); });
 *
 * Two rules for `fn`:
 *  - use only the `sql` it receives. The outer `sql` is a different connection (and with the local
 *    PGlite database, waiting for it inside a transaction never ends).
 *  - never send an email or call another service in it. The rows it locked stay locked meanwhile.
 */
export function transactionsFor({ db, embedded }) {
  // PGlite (local development and tests) has its own transaction function.
  if (embedded) return (fn) => db.transaction((tx) => fn(sqlFor(tx)));

  // PostgreSQL: BEGIN and COMMIT must run on the same connection, so take one out of the pool.
  return async (fn) => {
    const client = await db.connect();
    let brokenConnection;
    try {
      await client.query("BEGIN");
      const result = await fn(sqlFor(client));
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch((rollbackError) => { brokenConnection = rollbackError; });
      throw error;
    } finally {
      // Always give the connection back. Passing an error makes the pool throw a broken one away.
      client.release(brokenConnection);
    }
  };
}

/** Like connect() in the root database.mjs, plus `withTransaction`. */
export async function connect() {
  // The root connect() checks the settings and the migrations and makes `sign`, but it keeps its
  // connection to itself. So let it do its checks, close it, and open the connection the app keeps.
  const checked = await checkAndConnect();
  await checked.close();
  const database = await openDatabase();
  return {
    sql: sqlFor(database.db),
    withTransaction: transactionsFor(database),
    sign: checked.sign,
    close: database.close,
  };
}
