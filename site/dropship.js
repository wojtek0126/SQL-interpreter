(function (root, factory) {
  const dataset = factory();
  if (typeof module === "object" && module.exports) module.exports = dataset;
  else root.DropshipDataset = dataset;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const schemaSql = `
    PRAGMA foreign_keys = ON;
    CREATE TABLE suppliers (
      supplier_id INTEGER PRIMARY KEY,
      supplier_reference TEXT NOT NULL UNIQUE,
      supplier_name TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active', 'inactive'))
    );
    CREATE TABLE warehouses (
      warehouse_id INTEGER PRIMARY KEY,
      warehouse_reference TEXT NOT NULL UNIQUE,
      supplier_id INTEGER NOT NULL REFERENCES suppliers(supplier_id),
      warehouse_name TEXT NOT NULL,
      country_code TEXT NOT NULL CHECK (country_code GLOB '[A-Z][A-Z]')
    );
    CREATE TABLE products (
      product_id INTEGER PRIMARY KEY,
      sku TEXT NOT NULL UNIQUE,
      product_name TEXT NOT NULL,
      list_price_cents INTEGER NOT NULL CHECK (typeof(list_price_cents) = 'integer' AND list_price_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      status TEXT NOT NULL CHECK (status IN ('active', 'inactive'))
    );
    CREATE TABLE inventory (
      inventory_id INTEGER PRIMARY KEY,
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(warehouse_id),
      product_id INTEGER NOT NULL REFERENCES products(product_id),
      available_quantity INTEGER NOT NULL CHECK (typeof(available_quantity) = 'integer' AND available_quantity >= 0),
      supplier_cost_cents INTEGER NOT NULL CHECK (typeof(supplier_cost_cents) = 'integer' AND supplier_cost_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      updated_at TEXT NOT NULL,
      UNIQUE (warehouse_id, product_id),
      UNIQUE (inventory_id, product_id)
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
      status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'cancelled')),
      placed_at TEXT NOT NULL
    );
    CREATE TABLE order_items (
      order_item_id INTEGER PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(order_id),
      product_id INTEGER NOT NULL REFERENCES products(product_id),
      sku_snapshot TEXT NOT NULL,
      product_name_snapshot TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity > 0),
      unit_price_cents INTEGER NOT NULL CHECK (typeof(unit_price_cents) = 'integer' AND unit_price_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      UNIQUE (order_item_id, product_id)
    );
    CREATE TABLE shipments (
      shipment_id INTEGER PRIMARY KEY,
      shipment_reference TEXT NOT NULL UNIQUE,
      order_item_id INTEGER NOT NULL,
      inventory_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity > 0),
      status TEXT NOT NULL CHECK (status IN ('pending', 'shipped', 'delivered', 'cancelled')),
      tracking_reference TEXT UNIQUE,
      created_at TEXT NOT NULL,
      FOREIGN KEY (order_item_id, product_id) REFERENCES order_items(order_item_id, product_id),
      FOREIGN KEY (inventory_id, product_id) REFERENCES inventory(inventory_id, product_id)
    );
    CREATE INDEX warehouses_supplier ON warehouses(supplier_id);
    CREATE INDEX inventory_product ON inventory(product_id);
    CREATE INDEX orders_customer ON orders(customer_id);
    CREATE INDEX order_items_order ON order_items(order_id);
    CREATE INDEX order_items_product ON order_items(product_id);
    CREATE INDEX shipments_item ON shipments(order_item_id, status);
    CREATE INDEX shipments_inventory ON shipments(inventory_id);
  `;
  const seedRows = {
    suppliers: [
      [1, "SUP-001", "Demo Supplier A", "active"],
      [2, "SUP-002", "Demo Supplier B", "active"],
      [3, "SUP-003", "Demo Supplier C", "inactive"],
    ],
    warehouses: [
      [1, "WH-001", 1, "Demo East Warehouse", "US"],
      [2, "WH-002", 2, "Demo West Warehouse", "US"],
      [3, "WH-003", 3, "Demo Closed Warehouse", "GB"],
    ],
    products: [
      [1, "SKU-001", "Demo Bottle", 2500, "USD", "active"],
      [2, "SKU-002", "Demo Backpack", 6000, "USD", "active"],
      [3, "SKU-003", "Demo Mat", 3000, "USD", "active"],
      [4, "SKU-004", "Demo Retired Item", 1000, "USD", "inactive"],
    ],
    inventory: [
      [1, 1, 1, 5, 1200, "USD", "2025-06-01T10:00:00Z"],
      [2, 2, 1, 2, 1300, "USD", "2025-06-01T10:05:00Z"],
      [3, 1, 2, 0, 3500, "USD", "2025-06-01T10:00:00Z"],
      [4, 3, 3, 4, 1500, "USD", "2025-06-01T10:00:00Z"],
    ],
    customers: [
      [1, "CUS-001", "Demo Customer A"], [2, "CUS-002", "Demo Customer B"],
      [3, "CUS-003", "Demo Customer C"],
    ],
    orders: [
      [1, "ORD-001", 1, "confirmed", "2025-06-02T10:00:00Z"],
      [2, "ORD-002", 2, "pending", "2025-06-03T10:00:00Z"],
      [3, "ORD-003", 2, "cancelled", "2025-06-04T10:00:00Z"],
    ],
    order_items: [
      [1, 1, 1, "SKU-001", "Demo Bottle", 3, 2200, "USD"],
      [2, 1, 2, "SKU-002", "Demo Backpack", 1, 6000, "USD"],
      [3, 2, 1, "SKU-001", "Demo Bottle", 1, 2500, "USD"],
      [4, 3, 1, "SKU-001", "Demo Bottle", 1, 2500, "USD"],
    ],
    shipments: [
      [1, "SHIP-001", 1, 1, 1, 1, "shipped", "TRACK-001", "2025-06-02T11:00:00Z"],
      [2, "SHIP-002", 1, 2, 1, 1, "pending", null, "2025-06-02T12:00:00Z"],
      [3, "SHIP-003", 1, 1, 1, 1, "cancelled", null, "2025-06-02T13:00:00Z"],
      [4, "SHIP-004", 2, 3, 2, 1, "delivered", "TRACK-004", "2025-06-03T11:00:00Z"],
    ],
  };
  const examples = [
    ["Supplier warehouse stock", `SELECT s.supplier_name, w.warehouse_name, p.sku,
       i.available_quantity, i.updated_at
FROM inventory i JOIN warehouses w ON w.warehouse_id = i.warehouse_id
JOIN suppliers s ON s.supplier_id = w.supplier_id
JOIN products p ON p.product_id = i.product_id
ORDER BY i.inventory_id;`],
    ["Active products without active supplier stock", `SELECT p.sku, p.product_name
FROM products p
WHERE p.status = 'active' AND NOT EXISTS (
  SELECT 1 FROM inventory i JOIN warehouses w ON w.warehouse_id = i.warehouse_id
  JOIN suppliers s ON s.supplier_id = w.supplier_id
  WHERE i.product_id = p.product_id AND i.available_quantity > 0 AND s.status = 'active'
) ORDER BY p.product_id;`],
    ["Open quantities by order line", `SELECT o.order_reference, oi.sku_snapshot, oi.quantity,
       COALESCE(SUM(CASE WHEN s.status IN ('pending', 'shipped', 'delivered') THEN s.quantity ELSE 0 END), 0) AS assigned,
       oi.quantity - COALESCE(SUM(CASE WHEN s.status IN ('pending', 'shipped', 'delivered') THEN s.quantity ELSE 0 END), 0) AS unassigned
FROM orders o JOIN order_items oi ON oi.order_id = o.order_id
LEFT JOIN shipments s ON s.order_item_id = oi.order_item_id
WHERE o.status IN ('pending', 'confirmed')
GROUP BY oi.order_item_id ORDER BY oi.order_item_id;`],
    ["Order merchandise totals", `SELECT o.order_reference, oi.currency,
       SUM(oi.quantity * oi.unit_price_cents) AS merchandise_cents
FROM orders o JOIN order_items oi ON oi.order_id = o.order_id
WHERE o.status IN ('pending', 'confirmed')
GROUP BY o.order_id, oi.currency ORDER BY o.order_id, oi.currency;`],
    ["Customers without orders", `SELECT c.customer_reference, c.display_name
FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL ORDER BY c.customer_id;`],
    ["Historical versus current prices", `SELECT o.order_reference, oi.sku_snapshot, oi.currency,
       oi.unit_price_cents AS ordered_cents, p.currency AS current_currency,
       p.list_price_cents AS current_cents
FROM order_items oi JOIN orders o ON o.order_id = oi.order_id
JOIN products p ON p.product_id = oi.product_id
WHERE oi.unit_price_cents <> p.list_price_cents OR oi.currency <> p.currency
ORDER BY oi.order_item_id;`],
  ];
  const joins = [
    ["INNER JOIN", "List warehouses with their suppliers.",
      "SELECT w.warehouse_name, s.supplier_name\nFROM warehouses w INNER JOIN suppliers s ON s.supplier_id = w.supplier_id;"],
    ["LEFT JOIN (LEFT OUTER JOIN)", "Keep all customers, including those without orders.",
      "SELECT c.customer_reference, o.order_reference\nFROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id;"],
    ["RIGHT OUTER JOIN", "Keep all products, including products without inventory.",
      "SELECT p.sku, i.available_quantity\nFROM inventory i RIGHT OUTER JOIN products p ON i.product_id = p.product_id;"],
    ["FULL OUTER JOIN", "Keep every order line and shipment; only shipped lines match.",
      "SELECT oi.sku_snapshot, s.shipment_reference, s.status\nFROM order_items oi FULL OUTER JOIN shipments s ON s.order_item_id = oi.order_item_id AND s.status = 'shipped';"],
  ];
  return { schemaSql, seedRows, examples, joins };
});
