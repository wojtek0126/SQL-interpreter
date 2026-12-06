const test = require("node:test");
const assert = require("node:assert/strict");
const initSqlJs = require("sql.js");
const dataset = require("../site/holidays.js");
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

test("holiday queries and join lessons execute and report reservations correctly", async () => {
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
    assert.deepEqual(db.exec(dataset.examples[1][1])[0].values, [["TRAV-004", "Demo Traveler D"]]);
    const availability = [
      ["Demo Seaside Hotel", "Double", 3, 2, 1],
      ["Demo Seaside Hotel", "Suite", 2, 1, 1],
      ["Demo Mountain Lodge", "Cabin", 4, 0, 4],
    ];
    assert.deepEqual(db.exec(dataset.examples[2][1])[0].values, availability);
    db.run("INSERT INTO reservation_rooms VALUES (99, 1, 1, 'Double', '2025-07-01', '2025-07-02', 1, 10000, 'USD')");
    assert.deepEqual(db.exec(dataset.examples[2][1])[0].values, availability);
    db.run("DELETE FROM reservation_rooms WHERE reservation_room_id = 99");
    const totals = [["RES-001", "USD", 70000], ["RES-002", "USD", 36000]];
    assert.deepEqual(db.exec(dataset.examples[3][1])[0].values, totals);
    db.run("INSERT INTO payments VALUES (99, 'PAY-099', 1, 70000, 'USD', 'failed', '2025-01-01T10:06:00Z')");
    assert.deepEqual(db.exec(dataset.examples[3][1])[0].values, totals);
    assert.deepEqual(db.exec(dataset.examples[4][1])[0].values, [["USD", 70000]]);
    assert.deepEqual(db.exec(dataset.examples[5][1])[0].values, [
      ["RES-001", "Double", "USD", 10000, "USD", 12000],
    ]);
    db.run("UPDATE room_types SET nightly_cents = 13000 WHERE room_type_id = 1");
    assert.equal(db.exec("SELECT nightly_cents FROM reservation_rooms WHERE reservation_room_id = 1")[0].values[0][0], 10000);
  } finally {
    db.close();
  }
});

test("holiday constraints reject invalid references, inventory, amounts and date ordering", async () => {
  const db = await createDatabase();
  try {
    for (const sql of [
      "UPDATE accommodations SET destination_id = 999 WHERE accommodation_id = 1",
      "UPDATE reservations SET traveler_id = 999 WHERE reservation_id = 1",
      "UPDATE reservations SET status = 'unknown' WHERE reservation_id = 1",
      "UPDATE room_types SET total_rooms = 0 WHERE room_type_id = 1",
      "UPDATE room_types SET nightly_cents = 1.5 WHERE room_type_id = 1",
      "UPDATE room_types SET currency = 'usd' WHERE room_type_id = 1",
      "UPDATE reservation_rooms SET check_out = check_in WHERE reservation_room_id = 1",
      "UPDATE reservation_rooms SET quantity = 0 WHERE reservation_room_id = 1",
      "UPDATE reservation_rooms SET nightly_cents = -1 WHERE reservation_room_id = 1",
      "UPDATE payments SET amount_cents = -1 WHERE payment_id = 1",
      "UPDATE payments SET payment_reference = 'PAY-001' WHERE payment_id = 2",
      "DELETE FROM travelers WHERE traveler_id = 1",
    ]) assert.throws(() => db.run(sql), /constraint failed/i, sql);
  } finally {
    db.close();
  }
});
