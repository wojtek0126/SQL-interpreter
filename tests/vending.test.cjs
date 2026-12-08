const test = require("node:test");
const assert = require("node:assert/strict");
const initSqlJs = require("sql.js");
const vending = require("../site/vending.js");
const { validate } = require("../site/query-policy.js");

async function createDatabase() {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run(vending.schemaSql);
  for (const [table, rows] of Object.entries(vending.seedRows)) {
    const placeholders = rows[0].map(() => "?").join(", ");
    for (const row of rows) db.run(`INSERT INTO ${table} VALUES (${placeholders})`, row);
  }
  return db;
}

test("vending examples verify retries, transaction state and inventory", async () => {
  const db = await createDatabase();
  try {
    for (const [, sql] of vending.examples) {
      assert.equal(validate(sql, "user"), "SELECT");
      assert.doesNotThrow(() => db.exec(sql));
    }
    for (const [, , sql] of vending.joins) {
      assert.equal(validate(sql, "user"), "SELECT");
      assert.doesNotThrow(() => db.exec(sql));
    }
    const rows = (index) => db.exec(vending.examples[index][1])[0]?.values ?? [];
    assert.deepEqual(rows(0), [[1, 1]]);
    assert.deepEqual(rows(1), [[1, 9, 1]]);
    assert.deepEqual(rows(2), [["TX-1042", 3, 200, 200, "completed"]]);
    assert.deepEqual(rows(3), [
      ["REQ-004", "TX-1043", 200, "failed"],
      ["REQ-006", "TX-1045", 202, "pending"],
      ["REQ-007", "TX-1046", 200, null],
    ]);
    assert.deepEqual(rows(4), []);
    assert.deepEqual(rows(5), [["M-001", "Water", 0], ["M-001", "Safety mask", 2]]);
    assert.deepEqual(rows(6), []);
    assert.deepEqual(rows(7), []);
    assert.deepEqual(rows(8), [["TX-1043", "M-001", "MASK", 1, "failed"], ["TX-1045", "M-003", "MASK", 1, "pending"]]);
    assert.equal(rows(9).length, 2);

    db.run("UPDATE inventory SET stock = 8 WHERE machine_id = 'M-001' AND product_id = 'GLOVES'");
    assert.deepEqual(rows(1), [[1, 8, 0]]);
    assert.deepEqual(rows(6), [["M-001", "GLOVES", 8, 9]]);
    db.run("INSERT INTO stock_movements VALUES ('MOV-008', 'M-001', 'GLOVES', 'TX-1042', -1, 'dispense', '2025-06-01T09:00:02Z')");
    assert.deepEqual(rows(7), [["TX-1042", 1, 2]]);
    db.run("INSERT INTO request_attempts VALUES ('REQ-009', 'TX-1042', 'M-001', 'MASK', 1, 200, '2025-06-01T09:00:03Z')");
    assert.deepEqual(rows(4), [["TX-1042", 4]]);
    db.run("DELETE FROM stock_movements WHERE transaction_id = 'TX-1042'");
    db.run("DELETE FROM transactions WHERE transaction_id = 'TX-1042'");
    assert.deepEqual(rows(0), [[0, 0]]);
    assert.ok(rows(3).some((row) => row[0] === "REQ-001" && row[3] === null));
    db.run("DELETE FROM stock_movements WHERE machine_id = 'M-001' AND product_id = 'GLOVES'");
    db.run("DELETE FROM inventory WHERE machine_id = 'M-001' AND product_id = 'GLOVES'");
    assert.deepEqual(rows(1), [[0, null, 0]]);
  } finally {
    db.close();
  }
});

test("vending schema rejects duplicate IDs and invalid stock", async () => {
  const db = await createDatabase();
  try {
    for (const sql of [
      "INSERT INTO transactions VALUES ('TX-1042', 'M-001', 'GLOVES', 1, 'completed')",
      "UPDATE inventory SET stock = -1 WHERE machine_id = 'M-001' AND product_id = 'GLOVES'",
      "UPDATE inventory SET stock = 1.5 WHERE machine_id = 'M-001' AND product_id = 'GLOVES'",
      "UPDATE transactions SET quantity = 0 WHERE transaction_id = 'TX-1042'",
      "UPDATE stock_movements SET machine_id = 'M-999' WHERE movement_id = 'MOV-001'",
    ]) assert.throws(() => db.run(sql), /constraint failed/i, sql);
  } finally {
    db.close();
  }
});
