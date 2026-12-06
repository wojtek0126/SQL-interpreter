(function (root, factory) {
  const dataset = factory();
  if (typeof module === "object" && module.exports) module.exports = dataset;
  else root.HotelWarehouseDataset = dataset;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const schemaSql = `
    PRAGMA foreign_keys = ON;
    CREATE TABLE hotels (
      hotel_id INTEGER PRIMARY KEY,
      hotel_reference TEXT NOT NULL UNIQUE,
      hotel_name TEXT NOT NULL
    );
    CREATE TABLE warehouses (
      warehouse_id INTEGER PRIMARY KEY,
      warehouse_reference TEXT NOT NULL UNIQUE,
      hotel_id INTEGER NOT NULL REFERENCES hotels(hotel_id),
      warehouse_name TEXT NOT NULL
    );
    CREATE TABLE suppliers (
      supplier_id INTEGER PRIMARY KEY,
      supplier_reference TEXT NOT NULL UNIQUE,
      supplier_name TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active', 'inactive'))
    );
    CREATE TABLE supplies (
      supply_id INTEGER PRIMARY KEY,
      sku TEXT NOT NULL UNIQUE,
      supply_name TEXT NOT NULL,
      unit TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active', 'inactive'))
    );
    CREATE TABLE inventory (
      inventory_id INTEGER PRIMARY KEY,
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(warehouse_id),
      supply_id INTEGER NOT NULL REFERENCES supplies(supply_id),
      on_hand INTEGER NOT NULL CHECK (typeof(on_hand) = 'integer' AND on_hand >= 0),
      reorder_level INTEGER NOT NULL CHECK (typeof(reorder_level) = 'integer' AND reorder_level >= 0),
      updated_at TEXT NOT NULL,
      UNIQUE (warehouse_id, supply_id),
      UNIQUE (inventory_id, warehouse_id)
    );
    CREATE TABLE purchase_orders (
      purchase_order_id INTEGER PRIMARY KEY,
      order_reference TEXT NOT NULL UNIQUE,
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(warehouse_id),
      supplier_id INTEGER NOT NULL REFERENCES suppliers(supplier_id),
      status TEXT NOT NULL CHECK (status IN ('draft', 'ordered', 'closed', 'cancelled')),
      ordered_at TEXT NOT NULL,
      UNIQUE (purchase_order_id, warehouse_id)
    );
    CREATE TABLE purchase_items (
      purchase_item_id INTEGER PRIMARY KEY,
      purchase_order_id INTEGER NOT NULL,
      warehouse_id INTEGER NOT NULL,
      inventory_id INTEGER NOT NULL,
      supply_name_snapshot TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity > 0),
      unit_cost_cents INTEGER NOT NULL CHECK (typeof(unit_cost_cents) = 'integer' AND unit_cost_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      FOREIGN KEY (purchase_order_id, warehouse_id) REFERENCES purchase_orders(purchase_order_id, warehouse_id),
      FOREIGN KEY (inventory_id, warehouse_id) REFERENCES inventory(inventory_id, warehouse_id),
      UNIQUE (purchase_item_id, inventory_id)
    );
    CREATE TABLE stock_movements (
      movement_id INTEGER PRIMARY KEY,
      movement_reference TEXT NOT NULL UNIQUE,
      inventory_id INTEGER NOT NULL REFERENCES inventory(inventory_id),
      purchase_item_id INTEGER,
      reason TEXT NOT NULL CHECK (reason IN ('purchase_received', 'issued', 'adjustment_in', 'adjustment_out')),
      quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity > 0),
      occurred_at TEXT NOT NULL,
      CHECK ((reason = 'purchase_received' AND purchase_item_id IS NOT NULL)
          OR (reason <> 'purchase_received' AND purchase_item_id IS NULL)),
      FOREIGN KEY (purchase_item_id, inventory_id) REFERENCES purchase_items(purchase_item_id, inventory_id)
    );
    CREATE INDEX warehouses_hotel ON warehouses(hotel_id);
    CREATE INDEX inventory_supply ON inventory(supply_id);
    CREATE INDEX orders_supplier ON purchase_orders(supplier_id);
    CREATE INDEX orders_warehouse ON purchase_orders(warehouse_id);
    CREATE INDEX purchase_items_order ON purchase_items(purchase_order_id);
    CREATE INDEX purchase_items_inventory ON purchase_items(inventory_id);
    CREATE INDEX movements_inventory ON stock_movements(inventory_id, occurred_at);
    CREATE INDEX movements_purchase_item ON stock_movements(purchase_item_id);
  `;
  const seedRows = {
    hotels: [[1, "HOTEL-001", "Demo City Hotel"], [2, "HOTEL-002", "Demo Coast Hotel"]],
    warehouses: [
      [1, "WH-001", 1, "Main Store"], [2, "WH-002", 1, "Housekeeping Store"],
      [3, "WH-003", 2, "Coast Store"],
    ],
    suppliers: [
      [1, "SUP-001", "Demo Linen Supplier", "active"],
      [2, "SUP-002", "Demo Amenities Supplier", "active"],
      [3, "SUP-003", "Demo Former Supplier", "inactive"],
    ],
    supplies: [
      [1, "LIN-001", "Demo Towel", "piece", "active"],
      [2, "AMEN-001", "Demo Soap", "piece", "active"],
      [3, "CLEAN-001", "Demo Cleaner", "bottle", "active"],
      [4, "LIN-002", "Demo Retired Linen", "piece", "inactive"],
      [5, "AMEN-002", "Demo Shampoo", "bottle", "active"],
    ],
    inventory: [
      [1, 1, 1, 6, 10, "2025-06-05T12:00:00Z"],
      [2, 1, 2, 40, 20, "2025-06-05T12:00:00Z"],
      [3, 2, 3, 2, 2, "2025-06-05T12:00:00Z"],
      [4, 3, 1, 15, 5, "2025-06-05T12:00:00Z"],
    ],
    purchase_orders: [
      [1, "PO-001", 1, 1, "ordered", "2025-06-01T09:00:00Z"],
      [2, "PO-002", 2, 2, "ordered", "2025-06-02T09:00:00Z"],
      [3, "PO-003", 3, 1, "cancelled", "2025-06-03T09:00:00Z"],
    ],
    purchase_items: [
      [1, 1, 1, 1, "Demo Towel", 20, 500, "USD"],
      [2, 1, 1, 2, "Demo Soap", 50, 100, "USD"],
      [3, 2, 2, 3, "Demo Cleaner", 10, 300, "USD"],
      [4, 3, 3, 4, "Demo Towel", 10, 500, "USD"],
    ],
    stock_movements: [
      [1, "MOVE-001", 1, 1, "purchase_received", 5, "2025-06-02T09:00:00Z"],
      [2, "MOVE-002", 1, 1, "purchase_received", 3, "2025-06-03T09:00:00Z"],
      [3, "MOVE-003", 1, null, "issued", 2, "2025-06-04T09:00:00Z"],
      [4, "MOVE-004", 2, 2, "purchase_received", 40, "2025-06-03T09:00:00Z"],
      [5, "MOVE-005", 3, null, "adjustment_out", 1, "2025-06-04T09:00:00Z"],
    ],
  };
  const examples = [
    ["Stock at or below reorder level", `SELECT h.hotel_name, w.warehouse_name, s.sku,
       i.on_hand, i.reorder_level
FROM inventory i JOIN warehouses w ON w.warehouse_id = i.warehouse_id
JOIN hotels h ON h.hotel_id = w.hotel_id JOIN supplies s ON s.supply_id = i.supply_id
WHERE s.status = 'active' AND i.on_hand <= i.reorder_level
ORDER BY i.inventory_id;`],
    ["Active supplies without inventory", `SELECT s.sku, s.supply_name
FROM supplies s LEFT JOIN inventory i ON i.supply_id = s.supply_id
WHERE s.status = 'active' AND i.inventory_id IS NULL ORDER BY s.supply_id;`],
    ["Outstanding purchase quantities", `SELECT po.order_reference, pi.supply_name_snapshot, pi.quantity,
       COALESCE(SUM(m.quantity), 0) AS received,
       pi.quantity - COALESCE(SUM(m.quantity), 0) AS outstanding
FROM purchase_orders po JOIN purchase_items pi ON pi.purchase_order_id = po.purchase_order_id
LEFT JOIN stock_movements m ON m.purchase_item_id = pi.purchase_item_id AND m.reason = 'purchase_received'
WHERE po.status = 'ordered'
GROUP BY pi.purchase_item_id ORDER BY pi.purchase_item_id;`],
    ["Purchase order totals", `SELECT po.order_reference, pi.currency,
       SUM(pi.quantity * pi.unit_cost_cents) AS ordered_cents
FROM purchase_orders po JOIN purchase_items pi ON pi.purchase_order_id = po.purchase_order_id
WHERE po.status IN ('ordered', 'closed')
GROUP BY po.purchase_order_id, pi.currency ORDER BY po.purchase_order_id, pi.currency;`],
    ["Issued supplies by warehouse", `SELECT w.warehouse_name, s.sku, SUM(m.quantity) AS issued
FROM stock_movements m JOIN inventory i ON i.inventory_id = m.inventory_id
JOIN warehouses w ON w.warehouse_id = i.warehouse_id
JOIN supplies s ON s.supply_id = i.supply_id
WHERE m.reason = 'issued'
GROUP BY i.inventory_id ORDER BY i.inventory_id;`],
    ["Suppliers without purchase orders", `SELECT s.supplier_reference, s.supplier_name
FROM suppliers s LEFT JOIN purchase_orders po ON po.supplier_id = s.supplier_id
WHERE po.purchase_order_id IS NULL ORDER BY s.supplier_id;`],
  ];
  const joins = [
    ["INNER JOIN", "List warehouses with their hotels.",
      "SELECT h.hotel_name, w.warehouse_name\nFROM hotels h INNER JOIN warehouses w ON w.hotel_id = h.hotel_id;"],
    ["LEFT JOIN (LEFT OUTER JOIN)", "Keep every supplier, even those without orders.",
      "SELECT s.supplier_name, po.order_reference\nFROM suppliers s LEFT JOIN purchase_orders po ON po.supplier_id = s.supplier_id;"],
    ["RIGHT OUTER JOIN", "Keep all supplies, including those without inventory.",
      "SELECT s.sku, i.on_hand\nFROM inventory i RIGHT OUTER JOIN supplies s ON i.supply_id = s.supply_id;"],
    ["FULL OUTER JOIN", "Keep purchase lines and movements; only receipts match.",
      "SELECT pi.supply_name_snapshot, m.movement_reference, m.reason\nFROM purchase_items pi FULL OUTER JOIN stock_movements m ON m.purchase_item_id = pi.purchase_item_id AND m.reason = 'purchase_received';"],
  ];
  return { schemaSql, seedRows, examples, joins };
});
