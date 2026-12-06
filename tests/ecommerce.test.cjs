const test = require("node:test");
const assert = require("node:assert/strict");
const initSqlJs = require("sql.js");
const dataset = require("../site/ecommerce.js");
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

test("e-commerce examples and join lessons execute under the read-only policy", async () => {
  const db = await createDatabase();
  try {
    for (const [, sql] of dataset.examples) {
      assert.equal(validate(sql, "user"), "SELECT");
      assert.doesNotThrow(() => db.exec(sql));
    }
    for (const [, , sql] of dataset.joins) assert.doesNotThrow(() => db.exec(sql));
    assert.deepEqual(db.exec(dataset.examples[1][1])[0].values, [[5, "Casey Patel"]]);
    assert.deepEqual(db.exec(dataset.examples[2][1])[0].values, [
      ["CB-001", "USB cable", 0], ["MS-001", "Wireless mouse", 1],
    ]);
    assert.deepEqual(db.exec(dataset.examples[4][1])[0].values, [["SHOP-103", "2025-06-03T12:00:00Z"]]);
    assert.equal(db.exec(dataset.examples[6][1]).length, 0);
  } finally {
    db.close();
  }
});

test("order totals use purchase prices and count each line and shipping once", async () => {
  const db = await createDatabase();
  try {
    const total = dataset.examples[0][1];
    const totals = db.exec(total)[0].values;
    assert.deepEqual(totals.find(([number]) => number === "SHOP-101"), ["SHOP-101", "USD", 12596]);
    db.run("UPDATE products SET price_cents = 9999 WHERE product_id = 1");
    assert.deepEqual(db.exec(total)[0].values, totals);
  } finally {
    db.close();
  }
});

test("constraints reject invalid stock, amounts, references and duplicate checkout keys", async () => {
  const db = await createDatabase();
  try {
    for (const sql of [
      "UPDATE inventory SET reserved = on_hand + 1 WHERE product_id = 1",
      "UPDATE inventory SET on_hand = -1 WHERE product_id = 1",
      "UPDATE order_items SET quantity = 0 WHERE order_item_id = 1",
      "UPDATE order_items SET unit_price_cents = 1.5 WHERE order_item_id = 1",
      "UPDATE order_items SET discount_cents = 999999 WHERE order_item_id = 1",
      "UPDATE orders SET status = 'unknown' WHERE order_id = 101",
      "UPDATE orders SET customer_id = 999 WHERE order_id = 101",
      "UPDATE payments SET idempotency_key = 'checkout-101-1' WHERE payment_id = 2",
      "UPDATE products SET sku = 'KB-001' WHERE product_id = 2",
      "DELETE FROM orders WHERE order_id = 101",
    ]) assert.throws(() => db.run(sql), /constraint failed/i, sql);
  } finally {
    db.close();
  }
});
