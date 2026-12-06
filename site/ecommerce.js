(function (root, factory) {
  const dataset = factory();
  if (typeof module === "object" && module.exports) module.exports = dataset;
  else root.EcommerceDataset = dataset;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const schemaSql = `
    PRAGMA foreign_keys = ON;
    CREATE TABLE customers (
      customer_id INTEGER PRIMARY KEY, name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE, created_at TEXT NOT NULL
    );
    CREATE TABLE categories (
      category_id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE
    );
    CREATE TABLE products (
      product_id INTEGER PRIMARY KEY,
      category_id INTEGER NOT NULL REFERENCES categories(category_id),
      sku TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (typeof(price_cents) = 'integer' AND price_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
    );
    CREATE TABLE inventory (
      product_id INTEGER PRIMARY KEY REFERENCES products(product_id),
      on_hand INTEGER NOT NULL CHECK (typeof(on_hand) = 'integer' AND on_hand >= 0),
      reserved INTEGER NOT NULL DEFAULT 0
        CHECK (typeof(reserved) = 'integer' AND reserved >= 0 AND reserved <= on_hand),
      reorder_point INTEGER NOT NULL DEFAULT 5
        CHECK (typeof(reorder_point) = 'integer' AND reorder_point >= 0)
    );
    CREATE TABLE orders (
      order_id INTEGER PRIMARY KEY, order_number TEXT NOT NULL UNIQUE,
      customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
      status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'shipped', 'completed', 'cancelled')),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      placed_at TEXT NOT NULL, shipping_name TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      shipping_cents INTEGER NOT NULL DEFAULT 0
        CHECK (typeof(shipping_cents) = 'integer' AND shipping_cents >= 0)
    );
    CREATE TABLE order_items (
      order_item_id INTEGER PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(order_id),
      product_id INTEGER NOT NULL REFERENCES products(product_id),
      sku_snapshot TEXT NOT NULL, name_snapshot TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity > 0),
      unit_price_cents INTEGER NOT NULL
        CHECK (typeof(unit_price_cents) = 'integer' AND unit_price_cents >= 0),
      discount_cents INTEGER NOT NULL DEFAULT 0
        CHECK (typeof(discount_cents) = 'integer' AND discount_cents >= 0
               AND discount_cents <= quantity * unit_price_cents),
      tax_cents INTEGER NOT NULL DEFAULT 0
        CHECK (typeof(tax_cents) = 'integer' AND tax_cents >= 0)
    );
    CREATE TABLE payments (
      payment_id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(order_id),
      provider_reference TEXT NOT NULL UNIQUE, idempotency_key TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL CHECK (status IN ('pending', 'captured', 'failed', 'refunded')),
      amount_cents INTEGER NOT NULL
        CHECK (typeof(amount_cents) = 'integer' AND amount_cents > 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      created_at TEXT NOT NULL
    );
    CREATE TABLE shipments (
      shipment_id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(order_id),
      carrier TEXT NOT NULL, tracking_number TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL CHECK (status IN ('label_created', 'in_transit', 'delivered')),
      shipped_at TEXT, delivered_at TEXT,
      CHECK (delivered_at IS NULL OR shipped_at IS NOT NULL)
    );
    CREATE INDEX orders_customer_date ON orders(customer_id, placed_at);
    CREATE INDEX order_items_order ON order_items(order_id);
    CREATE INDEX order_items_product ON order_items(product_id);
    CREATE INDEX payments_order ON payments(order_id);
    CREATE INDEX shipments_order ON shipments(order_id);
    CREATE INDEX products_category ON products(category_id);
  `;
  const seedRows = {
    customers: [
      [1, "Alex Morgan", "alex@example.com", "2025-01-02T10:00:00Z"],
      [2, "Sam Rivera", "sam@example.com", "2025-02-10T09:30:00Z"],
      [3, "Jordan Lee", "jordan@example.com", "2025-03-14T15:00:00Z"],
      [4, "Taylor Chen", "taylor@example.com", "2025-04-08T11:00:00Z"],
      [5, "Casey Patel", "casey@example.com", "2025-05-12T08:00:00Z"],
    ],
    categories: [[1, "Electronics"], [2, "Home"], [3, "Accessories"]],
    products: [
      [1, 1, "KB-001", "Mechanical keyboard", 8900, "USD", 1],
      [2, 1, "MS-001", "Wireless mouse", 3500, "USD", 1],
      [3, 2, "MG-001", "Ceramic mug", 1500, "USD", 1],
      [4, 3, "BG-001", "Canvas bag", 2400, "USD", 1],
      [5, 1, "CB-001", "USB cable", 1200, "USD", 1],
      [6, 2, "LP-001", "Desk lamp", 4500, "USD", 0],
    ],
    inventory: [[1, 12, 1, 5], [2, 3, 2, 5], [3, 30, 0, 5], [4, 8, 2, 5], [5, 0, 0, 5], [6, 2, 0, 3]],
    orders: [
      [101, "SHOP-101", 1, "completed", "USD", "2025-06-01T10:00:00Z", "Alex Morgan", "10 Demo Street, Test City", 500],
      [102, "SHOP-102", 2, "shipped", "USD", "2025-06-02T11:00:00Z", "Sam Rivera", "20 Sample Road, Test City", 500],
      [103, "SHOP-103", 1, "paid", "USD", "2025-06-03T12:00:00Z", "Alex Morgan", "10 Demo Street, Test City", 0],
      [104, "SHOP-104", 3, "pending", "USD", "2025-06-04T09:00:00Z", "Jordan Lee", "30 Example Lane, Test City", 500],
      [105, "SHOP-105", 4, "cancelled", "USD", "2025-06-05T14:00:00Z", "Taylor Chen", "40 Fiction Avenue, Test City", 500],
    ],
    order_items: [
      [1, 101, 1, "KB-001", "Mechanical keyboard", 1, 8500, 0, 680],
      [2, 101, 3, "MG-001", "Ceramic mug", 2, 1500, 300, 216],
      [3, 102, 2, "MS-001", "Wireless mouse", 1, 3500, 0, 280],
      [4, 103, 4, "BG-001", "Canvas bag", 2, 2400, 0, 384],
      [5, 104, 1, "KB-001", "Mechanical keyboard", 1, 8900, 0, 712],
      [6, 104, 2, "MS-001", "Wireless mouse", 2, 3500, 0, 560],
      [7, 105, 3, "MG-001", "Ceramic mug", 1, 1500, 0, 120],
    ],
    payments: [
      [1, 101, "demo_pay_101", "checkout-101-1", "captured", 12596, "USD", "2025-06-01T10:01:00Z"],
      [2, 102, "demo_pay_102", "checkout-102-1", "captured", 4280, "USD", "2025-06-02T11:01:00Z"],
      [3, 103, "demo_fail_103", "checkout-103-1", "failed", 5184, "USD", "2025-06-03T12:01:00Z"],
      [4, 103, "demo_pay_103", "checkout-103-2", "captured", 5184, "USD", "2025-06-03T12:05:00Z"],
      [5, 104, "demo_pending_104", "checkout-104-1", "pending", 17672, "USD", "2025-06-04T09:01:00Z"],
    ],
    shipments: [
      [1, 101, "Demo Carrier", "DEMO-TRACK-101", "delivered", "2025-06-02T08:00:00Z", "2025-06-04T13:00:00Z"],
      [2, 102, "Demo Carrier", "DEMO-TRACK-102", "in_transit", "2025-06-03T08:00:00Z", null],
    ],
  };
  const examples = [
    ["Order totals (minor units)", `SELECT o.order_number, o.currency,
       SUM(i.quantity * i.unit_price_cents - i.discount_cents + i.tax_cents)
         + o.shipping_cents AS total_cents
FROM orders o JOIN order_items i ON i.order_id = o.order_id
GROUP BY o.order_id ORDER BY o.placed_at DESC;`],
    ["Customers without orders", `SELECT c.customer_id, c.name
FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id
WHERE o.order_id IS NULL;`],
    ["Low available stock", `SELECT p.sku, p.name, i.on_hand - i.reserved AS available
FROM products p JOIN inventory i ON i.product_id = p.product_id
WHERE p.active = 1 AND i.on_hand - i.reserved <= i.reorder_point
ORDER BY available;`],
    ["Captured payments by currency", `SELECT currency, SUM(amount_cents) AS captured_cents
FROM payments WHERE status = 'captured' GROUP BY currency;`],
    ["Paid orders awaiting shipment", `SELECT o.order_number, o.placed_at
FROM orders o LEFT JOIN shipments s ON s.order_id = o.order_id
WHERE o.status = 'paid' AND s.shipment_id IS NULL;`],
    ["Catalog versus historical prices", `SELECT o.order_number, i.sku_snapshot, i.unit_price_cents, p.price_cents AS current_price_cents
FROM order_items i JOIN products p ON p.product_id = i.product_id
JOIN orders o ON o.order_id = i.order_id
WHERE i.unit_price_cents <> p.price_cents;`],
    ["Reconcile captured payments", `WITH totals AS (
  SELECT o.order_id, o.currency,
         SUM(i.quantity * i.unit_price_cents - i.discount_cents + i.tax_cents)
           + o.shipping_cents AS total_cents
  FROM orders o JOIN order_items i ON i.order_id = o.order_id GROUP BY o.order_id
), captured AS (
  SELECT order_id, currency, SUM(amount_cents) AS paid_cents
  FROM payments WHERE status = 'captured' GROUP BY order_id, currency
)
SELECT o.order_number, t.total_cents, COALESCE(c.paid_cents, 0) AS paid_cents
FROM orders o JOIN totals t ON t.order_id = o.order_id
LEFT JOIN captured c ON c.order_id = o.order_id AND c.currency = t.currency
WHERE o.status IN ('paid', 'shipped', 'completed')
  AND t.total_cents <> COALESCE(c.paid_cents, 0);`],
  ];
  const joins = [
    ["INNER JOIN", "List order lines with their parent orders; only matching rows appear.",
      "SELECT o.order_number, i.sku_snapshot, i.quantity\nFROM orders o INNER JOIN order_items i ON i.order_id = o.order_id;"],
    ["LEFT JOIN (LEFT OUTER JOIN)", "Keep every customer, including customers who have never placed an order.",
      "SELECT c.name, o.order_number\nFROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id;"],
    ["RIGHT OUTER JOIN", "Keep every order, including orders with no shipment. Filter shipment status in ON to preserve unshipped orders.",
      "SELECT o.order_number, s.tracking_number\nFROM shipments s RIGHT OUTER JOIN orders o\n  ON s.order_id = o.order_id AND s.status = 'delivered';"],
    ["FULL OUTER JOIN", "Reconcile orders and captured payment attempts. Failed attempts remain unmatched, even with a valid order reference.",
      "SELECT o.order_number, p.provider_reference, p.status\nFROM orders o FULL OUTER JOIN payments p\n  ON p.order_id = o.order_id AND p.status = 'captured';"],
  ];
  return { schemaSql, seedRows, examples, joins };
});
