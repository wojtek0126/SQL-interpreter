const test = require("node:test");
const assert = require("node:assert/strict");
const initSqlJs = require("sql.js");
const booking = require("../site/booking.js");
const restaurant = require("../site/restaurant.js");
const { validate } = require("../site/query-policy.js");

async function createDatabase(dataset) {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run(dataset.schemaSql);
  for (const [table, rows] of Object.entries(dataset.seedRows)) {
    const placeholders = rows[0].map(() => "?").join(", ");
    for (const row of rows) db.run(`INSERT INTO ${table} VALUES (${placeholders})`, row);
  }
  return db;
}

function checkExamples(db, dataset) {
  for (const [, sql] of dataset.examples) {
    assert.equal(validate(sql, "user"), "SELECT");
    assert.doesNotThrow(() => db.exec(sql));
  }
  for (const [, , sql] of dataset.joins) {
    assert.equal(validate(sql, "user"), "SELECT");
    assert.doesNotThrow(() => db.exec(sql));
  }
}

test("booking examples count slot capacity independently of payment attempts", async () => {
  const db = await createDatabase(booking);
  try {
    checkExamples(db, booking);
    const availability = [
      ["SLOT-001", "Demo Provider A", "Demo Consultation", 2, 2, 0],
      ["SLOT-002", "Demo Provider B", "Demo Workshop", 4, 1, 3],
    ];
    assert.deepEqual(db.exec(booking.examples[0][1])[0].values, availability);
    db.run("INSERT INTO payments VALUES (99, 'PAY-099', 1, 4500, 'USD', 'failed', '2025-06-01T10:00:00Z')");
    assert.deepEqual(db.exec(booking.examples[0][1])[0].values, availability);
    assert.deepEqual(db.exec(booking.examples[1][1])[0].values, [["CUS-004", "Demo Customer D"]]);
    assert.deepEqual(db.exec(booking.examples[3][1])[0].values, [["USD", 4500]]);
    assert.deepEqual(db.exec(booking.examples[4][1])[0].values, [
      ["BOOK-001", "Demo Consultation", "USD", 4500, "USD", 5000],
    ]);
    db.run("UPDATE services SET price_cents = 6000 WHERE service_id = 1");
    assert.equal(db.exec("SELECT price_cents FROM bookings WHERE booking_id = 1")[0].values[0][0], 4500);
    for (const sql of [
      "UPDATE slots SET provider_id = 999 WHERE slot_id = 1",
      "UPDATE slots SET ends_at = starts_at WHERE slot_id = 1",
      "UPDATE slots SET capacity = 0 WHERE slot_id = 1",
      "UPDATE bookings SET customer_id = 999 WHERE booking_id = 1",
      "UPDATE bookings SET status = 'unknown' WHERE booking_id = 1",
      "UPDATE bookings SET price_cents = 1.5 WHERE booking_id = 1",
      "UPDATE bookings SET currency = 'usd' WHERE booking_id = 1",
      "INSERT INTO bookings VALUES (99, 'BOOK-099', 1, 1, 'Demo', 5000, 'USD', 'pending', '2025-06-01T09:00:00Z')",
      "UPDATE payments SET amount_cents = -1 WHERE payment_id = 1",
    ]) assert.throws(() => db.run(sql), /constraint failed/i, sql);
  } finally {
    db.close();
  }
});

test("restaurant examples calculate food totals without multiplying payment attempts", async () => {
  const db = await createDatabase(restaurant);
  try {
    checkExamples(db, restaurant);
    const totals = [["ORD-001", "USD", 2900], ["ORD-002", "USD", 3000]];
    assert.deepEqual(db.exec(restaurant.examples[0][1])[0].values, totals);
    db.run("INSERT INTO payments VALUES (99, 'PAY-099', 1, 2900, 'USD', 'failed', '2025-06-01T12:06:00Z')");
    assert.deepEqual(db.exec(restaurant.examples[0][1])[0].values, totals);
    assert.deepEqual(db.exec(restaurant.examples[1][1])[0].values, [["CUS-003", "Demo Customer C"]]);
    assert.deepEqual(db.exec(restaurant.examples[2][1])[0].values, [["ORD-001", "Demo Customer A", "TABLE-001", "open"]]);
    assert.deepEqual(db.exec(restaurant.examples[3][1])[0].values, [["USD", 3000]]);
    assert.deepEqual(db.exec(restaurant.examples[4][1])[0].values, [["ORD-001", "Demo Soup", "USD", 700, "USD", 800]]);
    db.run("UPDATE menu_items SET price_cents = 900 WHERE item_id = 1");
    assert.equal(db.exec("SELECT unit_price_cents FROM order_items WHERE order_item_id = 1")[0].values[0][0], 700);
    for (const sql of [
      "UPDATE dining_tables SET seats = 0 WHERE table_id = 1",
      "UPDATE menu_items SET price_cents = -1 WHERE item_id = 1",
      "UPDATE orders SET customer_id = 999 WHERE order_id = 1",
      "UPDATE orders SET table_id = 999 WHERE order_id = 1",
      "UPDATE orders SET status = 'unknown' WHERE order_id = 1",
      "UPDATE order_items SET quantity = 0 WHERE order_item_id = 1",
      "UPDATE order_items SET unit_price_cents = 1.5 WHERE order_item_id = 1",
      "UPDATE order_items SET status = 'unknown' WHERE order_item_id = 1",
      "UPDATE payments SET amount_cents = -1 WHERE payment_id = 1",
      "UPDATE payments SET payment_reference = 'PAY-001' WHERE payment_id = 2",
    ]) assert.throws(() => db.run(sql), /constraint failed/i, sql);
  } finally {
    db.close();
  }
});
