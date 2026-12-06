const test = require("node:test");
const assert = require("node:assert/strict");
const initSqlJs = require("sql.js");
const dataset = require("../site/dropship.js");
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

test("dropship examples and join lessons report stock, orders and split fulfillment", async () => {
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
    assert.deepEqual(db.exec(dataset.examples[1][1])[0].values, [
      ["SKU-002", "Demo Backpack"], ["SKU-003", "Demo Mat"],
    ]);
    assert.deepEqual(db.exec(dataset.examples[2][1])[0].values, [
      ["ORD-001", "SKU-001", 3, 2, 1],
      ["ORD-001", "SKU-002", 1, 1, 0],
      ["ORD-002", "SKU-001", 1, 0, 1],
    ]);
    const totals = [["ORD-001", "USD", 12600], ["ORD-002", "USD", 2500]];
    assert.deepEqual(db.exec(dataset.examples[3][1])[0].values, totals);
    db.run("INSERT INTO shipments VALUES (99, 'SHIP-099', 1, 2, 1, 1, 'pending', NULL, '2025-06-02T14:00:00Z')");
    assert.deepEqual(db.exec(dataset.examples[3][1])[0].values, totals);
    assert.deepEqual(db.exec(dataset.examples[4][1])[0].values, [["CUS-003", "Demo Customer C"]]);
    assert.deepEqual(db.exec(dataset.examples[5][1])[0].values, [
      ["ORD-001", "SKU-001", "USD", 2200, "USD", 2500],
    ]);
    db.run("UPDATE products SET list_price_cents = 2700 WHERE product_id = 1");
    assert.equal(db.exec("SELECT unit_price_cents FROM order_items WHERE order_item_id = 1")[0].values[0][0], 2200);
  } finally {
    db.close();
  }
});

test("dropship constraints reject invalid quantities, references and mismatched shipment products", async () => {
  const db = await createDatabase();
  try {
    for (const sql of [
      "UPDATE warehouses SET supplier_id = 999 WHERE warehouse_id = 1",
      "UPDATE inventory SET available_quantity = -1 WHERE inventory_id = 1",
      "UPDATE inventory SET available_quantity = 1.5 WHERE inventory_id = 1",
      "UPDATE inventory SET supplier_cost_cents = -1 WHERE inventory_id = 1",
      "UPDATE products SET currency = 'usd' WHERE product_id = 1",
      "UPDATE orders SET status = 'unknown' WHERE order_id = 1",
      "UPDATE order_items SET quantity = 0 WHERE order_item_id = 1",
      "UPDATE shipments SET quantity = 0 WHERE shipment_id = 1",
      "UPDATE shipments SET status = 'unknown' WHERE shipment_id = 1",
      "UPDATE shipments SET inventory_id = 3 WHERE shipment_id = 1",
      "UPDATE shipments SET order_item_id = 2 WHERE shipment_id = 1",
      "UPDATE shipments SET tracking_reference = 'TRACK-001' WHERE shipment_id = 4",
      "DELETE FROM suppliers WHERE supplier_id = 1",
    ]) assert.throws(() => db.run(sql), /constraint failed/i, sql);
  } finally {
    db.close();
  }
});
