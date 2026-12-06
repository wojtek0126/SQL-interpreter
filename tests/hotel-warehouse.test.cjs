const test = require("node:test");
const assert = require("node:assert/strict");
const initSqlJs = require("sql.js");
const dataset = require("../site/hotel-warehouse.js");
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

test("hotel examples and join lessons report warehouse and guest data", async () => {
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
      ["Demo City Hotel", "Main Store", "LIN-001", 6, 10],
      ["Demo City Hotel", "Housekeeping Store", "CLEAN-001", 2, 2],
    ]);
    assert.deepEqual(db.exec(dataset.examples[1][1])[0].values, [["AMEN-002", "Demo Shampoo"]]);
    assert.deepEqual(db.exec(dataset.examples[2][1])[0].values, [
      ["PO-001", "Demo Towel", 20, 8, 12],
      ["PO-001", "Demo Soap", 50, 40, 10],
      ["PO-002", "Demo Cleaner", 10, 0, 10],
    ]);
    const totals = [["PO-001", "USD", 15000], ["PO-002", "USD", 3000]];
    assert.deepEqual(db.exec(dataset.examples[3][1])[0].values, totals);
    db.run("INSERT INTO stock_movements VALUES (99, 'MOVE-099', 1, 1, 'purchase_received', 1, '2025-06-05T10:00:00Z')");
    assert.deepEqual(db.exec(dataset.examples[3][1])[0].values, totals);
    assert.deepEqual(db.exec(dataset.examples[4][1])[0].values, [["Main Store", "LIN-001", 2]]);
    assert.deepEqual(db.exec(dataset.examples[5][1])[0].values, [["SUP-003", "Demo Former Supplier"]]);
    assert.deepEqual(db.exec(dataset.examples[6][1])[0].values, [
      ["Demo City Hotel", "RES-001", "GUEST-001", "Demo Guest A"],
      ["Demo City Hotel", "RES-001", "GUEST-002", "Demo Guest B"],
    ]);
    assert.deepEqual(db.exec(dataset.examples[7][1])[0].values.map((row) => row[0]), [
      "CUS-001", "CUS-001", "CUS-002",
    ]);
    assert.deepEqual(db.exec(dataset.examples[8][1])[0].values, [["CUS-003", "Demo Customer C"]]);
    assert.deepEqual(db.exec(dataset.examples[9][1])[0].values, [
      ["RES-001", 2], ["RES-002", 1], ["RES-003", 1],
    ]);
    assert.deepEqual(db.exec(dataset.examples[10][1])[0].values, [["GUEST-004", "Demo Guest D"]]);
    db.run("UPDATE supplies SET supply_name = 'New name' WHERE supply_id = 1");
    assert.equal(db.exec("SELECT supply_name_snapshot FROM purchase_items WHERE purchase_item_id = 1")[0].values[0][0], "Demo Towel");
  } finally {
    db.close();
  }
});

test("hotel warehouse constraints reject invalid quantities and mismatched references", async () => {
  const db = await createDatabase();
  try {
    for (const sql of [
      "UPDATE warehouses SET hotel_id = 999 WHERE warehouse_id = 1",
      "UPDATE inventory SET on_hand = -1 WHERE inventory_id = 1",
      "UPDATE inventory SET reorder_level = 1.5 WHERE inventory_id = 1",
      "UPDATE purchase_orders SET status = 'unknown' WHERE purchase_order_id = 1",
      "UPDATE purchase_items SET quantity = 0 WHERE purchase_item_id = 1",
      "UPDATE purchase_items SET unit_cost_cents = -1 WHERE purchase_item_id = 1",
      "UPDATE purchase_items SET currency = 'usd' WHERE purchase_item_id = 1",
      "UPDATE purchase_items SET inventory_id = 3 WHERE purchase_item_id = 1",
      "UPDATE stock_movements SET inventory_id = 2 WHERE movement_id = 1",
      "UPDATE stock_movements SET purchase_item_id = NULL WHERE movement_id = 1",
      "UPDATE stock_movements SET reason = 'issued' WHERE movement_id = 1",
      "UPDATE stock_movements SET quantity = 0 WHERE movement_id = 1",
      "UPDATE stock_movements SET movement_reference = 'MOVE-001' WHERE movement_id = 2",
      "UPDATE reservations SET customer_id = 999 WHERE reservation_id = 1",
      "UPDATE reservations SET hotel_id = 999 WHERE reservation_id = 1",
      "UPDATE reservations SET check_out = check_in WHERE reservation_id = 1",
      "UPDATE reservations SET status = 'unknown' WHERE reservation_id = 1",
      "INSERT INTO reservation_guests VALUES (1, 1)",
      "INSERT INTO reservation_guests VALUES (1, 999)",
      "DELETE FROM hotels WHERE hotel_id = 1",
    ]) assert.throws(() => db.run(sql), /constraint failed/i, sql);
  } finally {
    db.close();
  }
});

test("legacy hotel warehouse data migrates without overwriting existing edits", async () => {
  const db = await createDatabase();
  try {
    db.run("DROP TABLE reservation_guests; DROP TABLE reservations; DROP TABLE guests; DROP TABLE customers;");
    db.run("UPDATE inventory SET on_hand = 42 WHERE inventory_id = 1");
    db.run("UPDATE hotels SET hotel_name = 'Changed hotel' WHERE hotel_id = 2");
    assert.equal(dataset.migrate(db), true);
    assert.equal(db.exec("SELECT on_hand FROM inventory WHERE inventory_id = 1")[0].values[0][0], 42);
    assert.deepEqual(db.exec("SELECT reservation_reference FROM reservations ORDER BY reservation_id")[0].values, [
      ["RES-001"], ["RES-003"],
    ]);
    assert.deepEqual(db.exec("SELECT * FROM reservation_guests ORDER BY reservation_id, guest_id")[0].values, [
      [1, 1], [1, 2], [3, 1],
    ]);
    db.run("UPDATE guests SET display_name = 'Edited guest' WHERE guest_id = 1");
    assert.equal(dataset.migrate(db), false);
    assert.equal(db.exec("SELECT display_name FROM guests WHERE guest_id = 1")[0].values[0][0], "Edited guest");
  } finally {
    db.close();
  }
});

test("migration succeeds when sample hotels have been deleted", async () => {
  const db = await createDatabase();
  try {
    db.run("DROP TABLE reservation_guests; DROP TABLE reservations; DROP TABLE guests; DROP TABLE customers;");
    db.run("DELETE FROM stock_movements; DELETE FROM purchase_items; DELETE FROM purchase_orders; DELETE FROM inventory; DELETE FROM warehouses; DELETE FROM hotels");
    assert.equal(dataset.migrate(db), true);
    assert.equal(db.exec("SELECT COUNT(*) FROM reservations")[0].values[0][0], 0);
    assert.equal(db.exec("SELECT COUNT(*) FROM customers")[0].values[0][0], 3);
    assert.equal(db.exec("SELECT COUNT(*) FROM guests")[0].values[0][0], 4);
  } finally {
    db.close();
  }
});
