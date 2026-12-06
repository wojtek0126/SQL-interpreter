const test = require("node:test");
const assert = require("node:assert/strict");
const initSqlJs = require("sql.js");
const dataset = require("../site/gambling.js");
const { validate } = require("../site/query-policy.js");

async function createDatabase() {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run(dataset.schemaSql);
  for (const [table, rows] of Object.entries(dataset.seedRows)) {
    const placeholders = rows[0].map(() => "?").join(", ");
    for (const row of rows) db.run(`INSERT INTO ${table} VALUES (${placeholders})`, row);
  }
  return db;
}

test("gambling examples and join lessons run in read-only mode", async () => {
  const db = await createDatabase();
  try {
    for (const [, sql] of dataset.examples) {
      assert.equal(validate(sql, "user"), "SELECT");
      assert.doesNotThrow(() => db.exec(sql));
    }
    for (const [, , sql] of dataset.joins) assert.doesNotThrow(() => db.exec(sql));
    assert.deepEqual(db.exec(dataset.examples[0][1])[0].values, [
      ["Demo Player A", "USD", 7500], ["Demo Player B", "USD", 4000],
      ["Demo Player C", "USD", 3000], ["Demo Player D", "EUR", 0],
    ]);
    assert.deepEqual(db.exec(dataset.examples[1][1])[0].values, [
      ["BET-002", 2000, "USD", "ROUND-002", "open"],
    ]);
    assert.deepEqual(db.exec(dataset.examples[4][1])[0].values, [["Archived demo game"]]);
    assert.equal(db.exec(dataset.examples[5][1]).length, 0);
    db.run("UPDATE wallet_entries SET amount_cents = 2000 WHERE entry_id = 3");
    assert.deepEqual(db.exec(dataset.examples[5][1])[0].values, [["BET-001", "USD", 2500, 2000]]);
  } finally {
    db.close();
  }
});

test("constraints reject invalid amounts, ledger directions, identifiers and references", async () => {
  const db = await createDatabase();
  try {
    for (const sql of [
      "UPDATE bets SET stake_cents = 0 WHERE bet_id = 1",
      "UPDATE bets SET stake_cents = 2.5 WHERE bet_id = 1",
      "UPDATE bets SET wallet_id = 999 WHERE bet_id = 1",
      "UPDATE settlements SET payout_cents = 1 WHERE outcome = 'lost'",
      "UPDATE settlements SET bet_id = 1 WHERE settlement_id = 2",
      "UPDATE wallet_entries SET direction = 'credit' WHERE entry_type = 'stake'",
      "UPDATE wallet_entries SET bet_id = NULL WHERE entry_type = 'stake'",
      "UPDATE wallet_entries SET external_reference = 'DEMO-DEP-001' WHERE entry_id = 6",
      "UPDATE player_controls SET daily_deposit_limit_cents = -1 WHERE player_id = 1",
      "UPDATE wallets SET currency = 'usd' WHERE wallet_id = 1",
      "DELETE FROM players WHERE player_id = 1",
    ]) assert.throws(() => db.run(sql), /constraint failed/i, sql);
  } finally {
    db.close();
  }
});
