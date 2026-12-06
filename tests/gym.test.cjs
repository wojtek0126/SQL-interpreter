const test = require("node:test");
const assert = require("node:assert/strict");
const initSqlJs = require("sql.js");
const dataset = require("../site/gym.js");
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

test("gym examples and join lessons run in read-only mode", async () => {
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
    assert.deepEqual(db.exec(dataset.examples[1][1])[0].values, [["MEM-004", "Demo Member D"]]);
    assert.deepEqual(db.exec(dataset.examples[2][1])[0].values, [
      ["SESSION-001", "Yoga", "Demo Trainer A", 2, 2, 0],
    ]);
    db.run("INSERT INTO payments VALUES (99, 'PAY-099', 2, 13000, 'USD', 'failed', '2025-06-01T09:10:00Z')");
    assert.deepEqual(db.exec(dataset.examples[2][1])[0].values, [
      ["SESSION-001", "Yoga", "Demo Trainer A", 2, 2, 0],
    ]);
    assert.deepEqual(db.exec(dataset.examples[3][1])[0].values, [
      ["MEM-001", 2], ["MEM-002", 1], ["MEM-003", 0], ["MEM-004", 0],
    ]);
    assert.deepEqual(db.exec(dataset.examples[4][1])[0].values, [["USD", 17500]]);
    assert.deepEqual(db.exec(dataset.examples[5][1])[0].values, [
      ["SUB-001", "Monthly", "USD", 4500, "USD", 5000],
    ]);
    db.run("UPDATE membership_plans SET price_cents = 6000 WHERE plan_id = 1");
    assert.equal(db.exec("SELECT price_cents FROM memberships WHERE membership_id = 1")[0].values[0][0], 4500);
  } finally {
    db.close();
  }
});

test("gym constraints reject invalid references, bookings, amounts and dates", async () => {
  const db = await createDatabase();
  try {
    for (const sql of [
      "UPDATE memberships SET member_id = 999 WHERE membership_id = 1",
      "UPDATE memberships SET price_cents = 1.5 WHERE membership_id = 1",
      "UPDATE memberships SET ends_on = '2020-01-01' WHERE membership_id = 1",
      "UPDATE membership_plans SET currency = 'usd' WHERE plan_id = 1",
      "UPDATE class_sessions SET capacity = 0 WHERE session_id = 1",
      "UPDATE class_sessions SET ends_at = starts_at WHERE session_id = 1",
      "UPDATE bookings SET status = 'unknown' WHERE booking_id = 1",
      "INSERT INTO bookings VALUES (99, 'BOOK-099', 1, 1, 'booked', '2025-06-01T10:00:00Z')",
      "UPDATE visits SET checked_out_at = '2020-01-01T00:00:00Z' WHERE visit_id = 1",
      "UPDATE payments SET amount_cents = -1 WHERE payment_id = 1",
      "DELETE FROM members WHERE member_id = 1",
    ]) assert.throws(() => db.run(sql), /constraint failed/i, sql);
  } finally {
    db.close();
  }
});
