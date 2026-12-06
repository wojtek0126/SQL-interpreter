(function (root, factory) {
  const dataset = factory();
  if (typeof module === "object" && module.exports) module.exports = dataset;
  else root.BookingDataset = dataset;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";
  const schemaSql = `
    PRAGMA foreign_keys = ON;
    CREATE TABLE providers (
      provider_id INTEGER PRIMARY KEY,
      provider_reference TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      active INTEGER NOT NULL CHECK (active IN (0, 1))
    );
    CREATE TABLE services (
      service_id INTEGER PRIMARY KEY,
      service_name TEXT NOT NULL UNIQUE,
      price_cents INTEGER NOT NULL CHECK (typeof(price_cents) = 'integer' AND price_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      active INTEGER NOT NULL CHECK (active IN (0, 1))
    );
    CREATE TABLE slots (
      slot_id INTEGER PRIMARY KEY,
      slot_reference TEXT NOT NULL UNIQUE,
      provider_id INTEGER NOT NULL REFERENCES providers(provider_id),
      service_id INTEGER NOT NULL REFERENCES services(service_id),
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL CHECK (ends_at > starts_at),
      capacity INTEGER NOT NULL CHECK (typeof(capacity) = 'integer' AND capacity > 0),
      status TEXT NOT NULL CHECK (status IN ('available', 'closed'))
    );
    CREATE TABLE customers (
      customer_id INTEGER PRIMARY KEY,
      customer_reference TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL
    );
    CREATE TABLE bookings (
      booking_id INTEGER PRIMARY KEY,
      booking_reference TEXT NOT NULL UNIQUE,
      slot_id INTEGER NOT NULL REFERENCES slots(slot_id),
      customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
      service_name_snapshot TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (typeof(price_cents) = 'integer' AND price_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
      booked_at TEXT NOT NULL,
      UNIQUE (slot_id, customer_id)
    );
    CREATE TABLE payments (
      payment_id INTEGER PRIMARY KEY,
      payment_reference TEXT NOT NULL UNIQUE,
      booking_id INTEGER NOT NULL REFERENCES bookings(booking_id),
      amount_cents INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer' AND amount_cents > 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
      created_at TEXT NOT NULL
    );
    CREATE INDEX slots_provider ON slots(provider_id, starts_at);
    CREATE INDEX slots_service ON slots(service_id);
    CREATE INDEX bookings_slot ON bookings(slot_id, status);
    CREATE INDEX bookings_customer ON bookings(customer_id);
    CREATE INDEX payments_booking ON payments(booking_id);
  `;
  const seedRows = {
    providers: [[1, "PROV-001", "Demo Provider A", 1], [2, "PROV-002", "Demo Provider B", 1]],
    services: [[1, "Demo Consultation", 5000, "USD", 1], [2, "Demo Workshop", 3000, "USD", 1], [3, "Demo Archived", 2000, "USD", 0]],
    slots: [
      [1, "SLOT-001", 1, 1, "2025-07-01T10:00:00Z", "2025-07-01T11:00:00Z", 2, "available"],
      [2, "SLOT-002", 2, 2, "2025-07-02T10:00:00Z", "2025-07-02T11:00:00Z", 4, "available"],
      [3, "SLOT-003", 1, 1, "2025-07-03T10:00:00Z", "2025-07-03T11:00:00Z", 1, "closed"],
    ],
    customers: [[1, "CUS-001", "Demo Customer A"], [2, "CUS-002", "Demo Customer B"], [3, "CUS-003", "Demo Customer C"], [4, "CUS-004", "Demo Customer D"]],
    bookings: [
      [1, "BOOK-001", 1, 1, "Demo Consultation", 4500, "USD", "confirmed", "2025-06-01T09:00:00Z"],
      [2, "BOOK-002", 1, 2, "Demo Consultation", 5000, "USD", "pending", "2025-06-02T09:00:00Z"],
      [3, "BOOK-003", 1, 3, "Demo Consultation", 5000, "USD", "cancelled", "2025-06-03T09:00:00Z"],
      [4, "BOOK-004", 2, 1, "Demo Workshop", 3000, "USD", "completed", "2025-06-04T09:00:00Z"],
    ],
    payments: [
      [1, "PAY-001", 1, 4500, "USD", "paid", "2025-06-01T09:05:00Z"],
      [2, "PAY-002", 2, 5000, "USD", "failed", "2025-06-02T09:05:00Z"],
      [3, "PAY-003", 2, 5000, "USD", "pending", "2025-06-02T09:10:00Z"],
      [4, "PAY-004", 4, 3000, "USD", "refunded", "2025-06-05T09:00:00Z"],
    ],
  };
  const examples = [
    ["Slot availability", `SELECT s.slot_reference, p.display_name, svc.service_name, s.capacity,
       COUNT(b.booking_id) AS booked, s.capacity - COUNT(b.booking_id) AS available
FROM slots s JOIN providers p ON p.provider_id = s.provider_id
JOIN services svc ON svc.service_id = s.service_id
LEFT JOIN bookings b ON b.slot_id = s.slot_id AND b.status IN ('pending', 'confirmed', 'completed')
WHERE s.status = 'available' GROUP BY s.slot_id ORDER BY s.slot_id;`],
    ["Customers without bookings", `SELECT c.customer_reference, c.display_name
FROM customers c LEFT JOIN bookings b ON b.customer_id = c.customer_id
WHERE b.booking_id IS NULL ORDER BY c.customer_id;`],
    ["Bookings and providers", `SELECT b.booking_reference, c.display_name, p.display_name AS provider, s.starts_at, b.status
FROM bookings b JOIN customers c ON c.customer_id = b.customer_id
JOIN slots s ON s.slot_id = b.slot_id JOIN providers p ON p.provider_id = s.provider_id
ORDER BY b.booking_id;`],
    ["Paid amounts by currency", `SELECT currency, SUM(amount_cents) AS paid_cents
FROM payments WHERE status = 'paid' GROUP BY currency ORDER BY currency;`],
    ["Historical versus current prices", `SELECT b.booking_reference, b.service_name_snapshot,
       b.currency, b.price_cents AS booked_cents, svc.currency AS current_currency, svc.price_cents AS current_cents
FROM bookings b JOIN slots s ON s.slot_id = b.slot_id JOIN services svc ON svc.service_id = s.service_id
WHERE b.price_cents <> svc.price_cents OR b.currency <> svc.currency ORDER BY b.booking_id;`],
  ];
  const joins = [
    ["INNER JOIN", "List bookings with customers.", "SELECT b.booking_reference, c.display_name\nFROM bookings b INNER JOIN customers c ON c.customer_id = b.customer_id;"],
    ["LEFT JOIN (LEFT OUTER JOIN)", "Keep all customers, including those without bookings.", "SELECT c.customer_reference, b.booking_reference\nFROM customers c LEFT JOIN bookings b ON b.customer_id = c.customer_id;"],
    ["RIGHT OUTER JOIN", "Keep all services, including those without slots.", "SELECT svc.service_name, s.slot_reference\nFROM slots s RIGHT OUTER JOIN services svc ON svc.service_id = s.service_id;"],
    ["FULL OUTER JOIN", "Keep all customers and bookings; only confirmed bookings match.", "SELECT c.customer_reference, b.booking_reference, b.status\nFROM customers c FULL OUTER JOIN bookings b ON b.customer_id = c.customer_id AND b.status = 'confirmed';"],
  ];
  return { schemaSql, seedRows, examples, joins };
});
