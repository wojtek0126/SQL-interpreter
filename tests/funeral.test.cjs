const test = require("node:test");
const assert = require("node:assert/strict");
const initSqlJs = require("sql.js");
const dataset = require("../site/funeral.js");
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

test("funeral home examples and join lessons report cases, services and payments", async () => {
  const db = await createDatabase();
  try {
    for (const [, sql] of dataset.examples) {
      assert.equal(validate(sql, "user"), "SELECT");
      assert.doesNotThrow(() => db.exec(sql));
    }
    for (const [, , sql] of dataset.joins) {
      assert.equal(validate(sql, "user"), "SELECT");
      assert.doesNotThrow(() => db.exec(sql));
    }
    assert.deepEqual(db.exec(dataset.examples[0][1])[0].values, [
      ["CASE-001", "Demo Home A", "Demo Client A", "Demo Person A", "scheduled"],
      ["CASE-002", "Demo Home A", "Demo Client B", "Demo Person B", "arranging"],
    ]);
    assert.deepEqual(db.exec(dataset.examples[1][1])[0].values, [["CLIENT-004", "Demo Client D"]]);
    assert.deepEqual(db.exec(dataset.examples[2][1])[0].values, [["CASE-002"]]);
    assert.deepEqual(db.exec(dataset.examples[3][1])[0].values, [
      ["CASE-001", "Demo arrangements", "2025-06-10T10:00:00Z"],
      ["CASE-001", "Demo ceremony", "2025-06-11T10:00:00Z"],
    ]);
    const totals = [["CASE-001", "USD", 150000], ["CASE-003", "USD", 120000]];
    assert.deepEqual(db.exec(dataset.examples[4][1])[0].values, totals);
    db.run("INSERT INTO payments VALUES (99, 'PAY-099', 1, 100000, 'USD', 'failed', '2025-06-03T11:00:00Z')");
    assert.deepEqual(db.exec(dataset.examples[4][1])[0].values, totals);
    assert.deepEqual(db.exec(dataset.examples[5][1])[0].values, [["USD", 150000]]);
    assert.deepEqual(db.exec(dataset.examples[6][1])[0].values, [
      ["CASE-001", "Demo arrangements", "USD", 100000, "USD", 120000],
    ]);
    db.run("UPDATE services SET price_cents = 130000 WHERE service_id = 1");
    assert.equal(db.exec("SELECT unit_price_cents FROM case_services WHERE case_service_id = 1")[0].values[0][0], 100000);
    db.run("UPDATE case_services SET status = 'cancelled' WHERE case_service_id IN (1, 2)");
    assert.deepEqual(db.exec(dataset.examples[2][1])[0].values, [["CASE-001"], ["CASE-002"]]);
  } finally {
    db.close();
  }
});

test("funeral home constraints reject invalid references, amounts and statuses", async () => {
  const db = await createDatabase();
  try {
    for (const sql of [
      "UPDATE cases SET client_id = 999 WHERE case_id = 1",
      "UPDATE cases SET deceased_id = 1 WHERE case_id = 2",
      "UPDATE cases SET status = 'unknown' WHERE case_id = 1",
      "UPDATE services SET price_cents = 1.5 WHERE service_id = 1",
      "UPDATE services SET currency = 'usd' WHERE service_id = 1",
      "UPDATE case_services SET service_id = 999 WHERE case_service_id = 1",
      "UPDATE case_services SET quantity = 0 WHERE case_service_id = 1",
      "UPDATE case_services SET unit_price_cents = -1 WHERE case_service_id = 1",
      "UPDATE case_services SET status = 'unknown' WHERE case_service_id = 1",
      "UPDATE payments SET amount_cents = -1 WHERE payment_id = 1",
      "UPDATE payments SET payment_reference = 'PAY-001' WHERE payment_id = 2",
      "DELETE FROM deceased WHERE deceased_id = 1",
    ]) assert.throws(() => db.run(sql), /constraint failed/i, sql);
  } finally {
    db.close();
  }
});
