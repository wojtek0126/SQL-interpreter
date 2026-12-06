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

test("hotel warehouse examples and join lessons report stock, receipts and costs", async () => {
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
      "DELETE FROM hotels WHERE hotel_id = 1",
    ]) assert.throws(() => db.run(sql), /constraint failed/i, sql);
  } finally {
    db.close();
  }
});
