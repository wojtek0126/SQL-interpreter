(function (root, factory) {
  const dataset = factory();
  if (typeof module === "object" && module.exports) module.exports = dataset;
  else root.VendingDataset = dataset;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";
  const schemaSql = `
    PRAGMA foreign_keys = ON;
    CREATE TABLE machines (
      machine_id VARCHAR PRIMARY KEY NOT NULL,
      location TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('online', 'offline', 'maintenance')),
      last_seen_at TEXT NOT NULL
    );
    CREATE TABLE products (
      product_id VARCHAR PRIMARY KEY NOT NULL,
      product_name TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (typeof(price_cents) = 'integer' AND price_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]')
    );
    CREATE TABLE inventory (
      machine_id VARCHAR NOT NULL REFERENCES machines(machine_id),
      product_id VARCHAR NOT NULL REFERENCES products(product_id),
      stock INTEGER NOT NULL CHECK (typeof(stock) = 'integer' AND stock >= 0),
      PRIMARY KEY (machine_id, product_id)
    );
    CREATE TABLE transactions (
      transaction_id VARCHAR PRIMARY KEY NOT NULL,
      machine_id VARCHAR NOT NULL REFERENCES machines(machine_id),
      product_id VARCHAR NOT NULL REFERENCES products(product_id),
      quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity > 0),
      status VARCHAR NOT NULL CHECK (status IN ('pending', 'completed', 'failed'))
    );
    CREATE TABLE request_attempts (
      request_id VARCHAR PRIMARY KEY NOT NULL,
      transaction_id VARCHAR NOT NULL,
      machine_id VARCHAR NOT NULL REFERENCES machines(machine_id),
      product_id VARCHAR NOT NULL REFERENCES products(product_id),
      quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity > 0),
      http_status INTEGER NOT NULL CHECK (typeof(http_status) = 'integer' AND http_status BETWEEN 100 AND 599),
      requested_at TEXT NOT NULL
    );
    CREATE TABLE stock_movements (
      movement_id VARCHAR PRIMARY KEY NOT NULL,
      machine_id VARCHAR NOT NULL,
      product_id VARCHAR NOT NULL,
      transaction_id VARCHAR REFERENCES transactions(transaction_id),
      delta INTEGER NOT NULL CHECK (typeof(delta) = 'integer' AND delta <> 0),
      reason TEXT NOT NULL CHECK (reason IN ('opening', 'restock', 'dispense', 'adjustment')),
      recorded_at TEXT NOT NULL,
      FOREIGN KEY (machine_id, product_id) REFERENCES inventory(machine_id, product_id)
    );
    CREATE INDEX attempts_transaction ON request_attempts(transaction_id);
    CREATE INDEX movements_inventory ON stock_movements(machine_id, product_id);
    CREATE INDEX movements_transaction ON stock_movements(transaction_id);
  `;
  const seedRows = {
    machines: [
      ["M-001", "Demo factory", "online", "2025-06-01T10:00:00Z"],
      ["M-002", "Demo warehouse", "offline", "2025-05-31T10:00:00Z"],
      ["M-003", "Demo office", "maintenance", "2025-06-01T09:00:00Z"],
    ],
    products: [
      ["GLOVES", "Gloves", 500, "USD"],
      ["MASK", "Safety mask", 250, "USD"],
      ["WATER", "Water", 200, "USD"],
    ],
    inventory: [
      ["M-001", "GLOVES", 9], ["M-001", "MASK", 2], ["M-001", "WATER", 0],
      ["M-002", "GLOVES", 4], ["M-002", "WATER", 5], ["M-003", "MASK", 3],
    ],
    transactions: [
      ["TX-1042", "M-001", "GLOVES", 1, "completed"],
      ["TX-1043", "M-001", "MASK", 1, "failed"],
      ["TX-1044", "M-002", "GLOVES", 2, "completed"],
      ["TX-1045", "M-003", "MASK", 1, "pending"],
    ],
    request_attempts: [
      ["REQ-001", "TX-1042", "M-001", "GLOVES", 1, 200, "2025-06-01T09:00:00Z"],
      ["REQ-002", "TX-1042", "M-001", "GLOVES", 1, 200, "2025-06-01T09:00:01Z"],
      ["REQ-003", "TX-1042", "M-001", "GLOVES", 1, 200, "2025-06-01T09:00:02Z"],
      ["REQ-004", "TX-1043", "M-001", "MASK", 1, 200, "2025-06-01T09:05:00Z"],
      ["REQ-005", "TX-1044", "M-002", "GLOVES", 2, 201, "2025-06-01T09:10:00Z"],
      ["REQ-006", "TX-1045", "M-003", "MASK", 1, 202, "2025-06-01T09:15:00Z"],
      ["REQ-007", "TX-1046", "M-001", "WATER", 1, 200, "2025-06-01T09:20:00Z"],
      ["REQ-008", "TX-1047", "M-001", "WATER", 1, 409, "2025-06-01T09:25:00Z"],
    ],
    stock_movements: [
      ["MOV-001", "M-001", "GLOVES", null, 10, "opening", "2025-06-01T08:00:00Z"],
      ["MOV-002", "M-001", "GLOVES", "TX-1042", -1, "dispense", "2025-06-01T09:00:00Z"],
      ["MOV-003", "M-001", "MASK", null, 2, "opening", "2025-06-01T08:00:00Z"],
      ["MOV-004", "M-002", "GLOVES", null, 6, "opening", "2025-06-01T08:00:00Z"],
      ["MOV-005", "M-002", "GLOVES", "TX-1044", -2, "dispense", "2025-06-01T09:10:00Z"],
      ["MOV-006", "M-002", "WATER", null, 5, "opening", "2025-06-01T08:00:00Z"],
      ["MOV-007", "M-003", "MASK", null, 3, "opening", "2025-06-01T08:00:00Z"],
    ],
  };
  const examples = [
    ["Interview: count TX-1042", `SELECT COUNT(*) AS transaction_count, COUNT(*) = 1 AS exactly_once
FROM transactions WHERE transaction_id = 'TX-1042';`],
    ["Interview: verify glove stock", `SELECT COUNT(*) AS inventory_rows, MAX(stock) AS stock,
       COUNT(*) = 1 AND MAX(stock) = 9 AS stock_is_9
FROM inventory WHERE machine_id = 'M-001' AND product_id = 'GLOVES';`],
    ["Retry attempts and transaction state", `SELECT r.transaction_id, COUNT(*) AS attempts,
       MIN(r.http_status) AS lowest_http_status, MAX(r.http_status) AS highest_http_status,
       t.status AS transaction_status
FROM request_attempts r LEFT JOIN transactions t ON t.transaction_id = r.transaction_id
GROUP BY r.transaction_id, t.status HAVING COUNT(*) > 1 ORDER BY r.transaction_id;`],
    ["Successful HTTP without completed transaction", `SELECT r.request_id, r.transaction_id, r.http_status, t.status
FROM request_attempts r LEFT JOIN transactions t ON t.transaction_id = r.transaction_id
WHERE r.http_status BETWEEN 200 AND 299 AND (t.transaction_id IS NULL OR t.status <> 'completed')
ORDER BY r.request_id;`],
    ["Conflicting retry payloads", `SELECT transaction_id, COUNT(*) AS attempts
FROM request_attempts GROUP BY transaction_id
HAVING COUNT(DISTINCT machine_id) > 1 OR COUNT(DISTINCT product_id) > 1
    OR COUNT(DISTINCT quantity) > 1 ORDER BY transaction_id;`],
    ["Low and empty stock", `SELECT i.machine_id, p.product_name, i.stock
FROM inventory i JOIN products p ON p.product_id = i.product_id
WHERE i.stock <= 2 ORDER BY i.stock, i.machine_id, i.product_id;`],
    ["Stock versus movement ledger", `SELECT i.machine_id, i.product_id, i.stock,
       COALESCE(SUM(m.delta), 0) AS ledger_stock
FROM inventory i LEFT JOIN stock_movements m
  ON m.machine_id = i.machine_id AND m.product_id = i.product_id
GROUP BY i.machine_id, i.product_id, i.stock
HAVING i.stock <> COALESCE(SUM(m.delta), 0) ORDER BY i.machine_id, i.product_id;`],
    ["Completed transactions versus dispenses", `SELECT t.transaction_id, t.quantity,
       COALESCE(SUM(CASE WHEN m.reason = 'dispense' THEN -m.delta ELSE 0 END), 0) AS dispensed
FROM transactions t LEFT JOIN stock_movements m
  ON m.transaction_id = t.transaction_id AND m.machine_id = t.machine_id AND m.product_id = t.product_id
WHERE t.status = 'completed' GROUP BY t.transaction_id, t.quantity
HAVING t.quantity <> COALESCE(SUM(CASE WHEN m.reason = 'dispense' THEN -m.delta ELSE 0 END), 0)
ORDER BY t.transaction_id;`],
    ["Non-completed transactions", `SELECT transaction_id, machine_id, product_id, quantity, status
FROM transactions WHERE status <> 'completed' ORDER BY transaction_id;`],
    ["Machines needing attention", `SELECT machine_id, location, status, last_seen_at
FROM machines WHERE status <> 'online' ORDER BY machine_id;`],
  ];
  const joins = [
    ["INNER JOIN", "List transactions with their product names.", "SELECT t.transaction_id, p.product_name, t.status\nFROM transactions t INNER JOIN products p ON p.product_id = t.product_id;"],
    ["LEFT JOIN (LEFT OUTER JOIN)", "Keep requests even when no transaction exists.", "SELECT r.request_id, r.transaction_id, t.status\nFROM request_attempts r LEFT JOIN transactions t ON t.transaction_id = r.transaction_id;"],
    ["RIGHT OUTER JOIN", "Keep products even when no transaction exists.", "SELECT p.product_name, t.transaction_id\nFROM transactions t RIGHT OUTER JOIN products p ON p.product_id = t.product_id;"],
    ["FULL OUTER JOIN", "Keep all requests and transactions, including unmatched records.", "SELECT r.request_id, r.transaction_id AS requested_id, t.transaction_id AS stored_id\nFROM request_attempts r FULL OUTER JOIN transactions t ON t.transaction_id = r.transaction_id;"],
  ];
  return { schemaSql, seedRows, examples, joins };
});
