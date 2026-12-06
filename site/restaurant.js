(function (root, factory) {
  const dataset = factory();
  if (typeof module === "object" && module.exports) module.exports = dataset;
  else root.RestaurantDataset = dataset;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";
  const schemaSql = `
    PRAGMA foreign_keys = ON;
    CREATE TABLE dining_tables (
      table_id INTEGER PRIMARY KEY,
      table_reference TEXT NOT NULL UNIQUE,
      seats INTEGER NOT NULL CHECK (typeof(seats) = 'integer' AND seats > 0),
      active INTEGER NOT NULL CHECK (active IN (0, 1))
    );
    CREATE TABLE menu_items (
      item_id INTEGER PRIMARY KEY,
      item_reference TEXT NOT NULL UNIQUE,
      item_name TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (typeof(price_cents) = 'integer' AND price_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      active INTEGER NOT NULL CHECK (active IN (0, 1))
    );
    CREATE TABLE customers (
      customer_id INTEGER PRIMARY KEY,
      customer_reference TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL
    );
    CREATE TABLE orders (
      order_id INTEGER PRIMARY KEY,
      order_reference TEXT NOT NULL UNIQUE,
      customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
      table_id INTEGER REFERENCES dining_tables(table_id),
      status TEXT NOT NULL CHECK (status IN ('open', 'served', 'closed', 'cancelled')),
      placed_at TEXT NOT NULL
    );
    CREATE TABLE order_items (
      order_item_id INTEGER PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(order_id),
      item_id INTEGER NOT NULL REFERENCES menu_items(item_id),
      item_name_snapshot TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity > 0),
      unit_price_cents INTEGER NOT NULL CHECK (typeof(unit_price_cents) = 'integer' AND unit_price_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      status TEXT NOT NULL CHECK (status IN ('ordered', 'served', 'cancelled'))
    );
    CREATE TABLE payments (
      payment_id INTEGER PRIMARY KEY,
      payment_reference TEXT NOT NULL UNIQUE,
      order_id INTEGER NOT NULL REFERENCES orders(order_id),
      amount_cents INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer' AND amount_cents > 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
      created_at TEXT NOT NULL
    );
    CREATE INDEX orders_customer ON orders(customer_id);
    CREATE INDEX orders_table ON orders(table_id, status);
    CREATE INDEX order_items_order ON order_items(order_id, status);
    CREATE INDEX order_items_menu ON order_items(item_id);
    CREATE INDEX payments_order ON payments(order_id);
  `;
  const seedRows = {
    dining_tables: [[1, "TABLE-001", 2, 1], [2, "TABLE-002", 4, 1], [3, "TABLE-003", 6, 0]],
    menu_items: [[1, "ITEM-001", "Demo Soup", 800, "USD", 1], [2, "ITEM-002", "Demo Pasta", 1500, "USD", 1], [3, "ITEM-003", "Demo Dessert", 700, "USD", 1], [4, "ITEM-004", "Demo Archived Dish", 900, "USD", 0]],
    customers: [[1, "CUS-001", "Demo Customer A"], [2, "CUS-002", "Demo Customer B"], [3, "CUS-003", "Demo Customer C"]],
    orders: [
      [1, "ORD-001", 1, 1, "open", "2025-06-01T12:00:00Z"],
      [2, "ORD-002", 2, null, "closed", "2025-06-01T13:00:00Z"],
      [3, "ORD-003", 1, 2, "cancelled", "2025-06-01T14:00:00Z"],
    ],
    order_items: [
      [1, 1, 1, "Demo Soup", 2, 700, "USD", "ordered"],
      [2, 1, 2, "Demo Pasta", 1, 1500, "USD", "served"],
      [3, 1, 3, "Demo Dessert", 1, 700, "USD", "cancelled"],
      [4, 2, 2, "Demo Pasta", 2, 1500, "USD", "served"],
      [5, 3, 1, "Demo Soup", 1, 800, "USD", "cancelled"],
    ],
    payments: [
      [1, "PAY-001", 1, 2900, "USD", "pending", "2025-06-01T12:05:00Z"],
      [2, "PAY-002", 2, 3000, "USD", "failed", "2025-06-01T13:05:00Z"],
      [3, "PAY-003", 2, 3000, "USD", "paid", "2025-06-01T13:10:00Z"],
      [4, "PAY-004", 3, 800, "USD", "refunded", "2025-06-01T14:05:00Z"],
    ],
  };
  const examples = [
    ["Order food totals", `SELECT o.order_reference, oi.currency, SUM(oi.quantity * oi.unit_price_cents) AS food_cents
FROM orders o JOIN order_items oi ON oi.order_id = o.order_id
WHERE o.status <> 'cancelled' AND oi.status <> 'cancelled'
GROUP BY o.order_id, oi.currency ORDER BY o.order_id, oi.currency;`],
    ["Customers without orders", `SELECT c.customer_reference, c.display_name
FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL ORDER BY c.customer_id;`],
    ["Open orders", `SELECT o.order_reference, c.display_name, t.table_reference, o.status
FROM orders o JOIN customers c ON c.customer_id = o.customer_id
LEFT JOIN dining_tables t ON t.table_id = o.table_id
WHERE o.status IN ('open', 'served') ORDER BY o.order_id;`],
    ["Paid amounts by currency", `SELECT currency, SUM(amount_cents) AS paid_cents
FROM payments WHERE status = 'paid' GROUP BY currency ORDER BY currency;`],
    ["Historical versus current menu prices", `SELECT o.order_reference, oi.item_name_snapshot, oi.currency,
       oi.unit_price_cents AS ordered_cents, m.currency AS current_currency, m.price_cents AS current_cents
FROM order_items oi JOIN orders o ON o.order_id = oi.order_id
JOIN menu_items m ON m.item_id = oi.item_id
WHERE oi.unit_price_cents <> m.price_cents OR oi.currency <> m.currency ORDER BY oi.order_item_id;`],
  ];
  const joins = [
    ["INNER JOIN", "List orders and their customers.", "SELECT o.order_reference, c.display_name\nFROM orders o INNER JOIN customers c ON c.customer_id = o.customer_id;"],
    ["LEFT JOIN (LEFT OUTER JOIN)", "Keep customers, including those without orders.", "SELECT c.customer_reference, o.order_reference\nFROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id;"],
    ["RIGHT OUTER JOIN", "Keep menu items, including those never ordered.", "SELECT m.item_name, oi.order_id\nFROM order_items oi RIGHT OUTER JOIN menu_items m ON oi.item_id = m.item_id;"],
    ["FULL OUTER JOIN", "Keep all customers and orders; only open orders match.", "SELECT c.customer_reference, o.order_reference, o.status\nFROM customers c FULL OUTER JOIN orders o ON o.customer_id = c.customer_id AND o.status = 'open';"],
  ];
  return { schemaSql, seedRows, examples, joins };
});
