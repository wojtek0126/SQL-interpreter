(function (root, factory) {
  const dataset = factory();
  if (typeof module === "object" && module.exports) module.exports = dataset;
  else root.HolidaysDataset = dataset;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const schemaSql = `
    PRAGMA foreign_keys = ON;
    CREATE TABLE destinations (
      destination_id INTEGER PRIMARY KEY,
      destination_name TEXT NOT NULL,
      country_code TEXT NOT NULL CHECK (country_code GLOB '[A-Z][A-Z]'),
      UNIQUE (destination_name, country_code)
    );
    CREATE TABLE accommodations (
      accommodation_id INTEGER PRIMARY KEY,
      accommodation_reference TEXT NOT NULL UNIQUE,
      destination_id INTEGER NOT NULL REFERENCES destinations(destination_id),
      accommodation_name TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active', 'inactive'))
    );
    CREATE TABLE room_types (
      room_type_id INTEGER PRIMARY KEY,
      accommodation_id INTEGER NOT NULL REFERENCES accommodations(accommodation_id),
      room_name TEXT NOT NULL,
      total_rooms INTEGER NOT NULL CHECK (typeof(total_rooms) = 'integer' AND total_rooms > 0),
      nightly_cents INTEGER NOT NULL CHECK (typeof(nightly_cents) = 'integer' AND nightly_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      UNIQUE (accommodation_id, room_name)
    );
    CREATE TABLE travelers (
      traveler_id INTEGER PRIMARY KEY,
      traveler_reference TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL
    );
    CREATE TABLE reservations (
      reservation_id INTEGER PRIMARY KEY,
      reservation_reference TEXT NOT NULL UNIQUE,
      traveler_id INTEGER NOT NULL REFERENCES travelers(traveler_id),
      status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'cancelled')),
      booked_at TEXT NOT NULL
    );
    CREATE TABLE reservation_rooms (
      reservation_room_id INTEGER PRIMARY KEY,
      reservation_id INTEGER NOT NULL REFERENCES reservations(reservation_id),
      room_type_id INTEGER NOT NULL REFERENCES room_types(room_type_id),
      room_name_snapshot TEXT NOT NULL,
      check_in TEXT NOT NULL,
      check_out TEXT NOT NULL CHECK (check_out > check_in),
      quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity > 0),
      nightly_cents INTEGER NOT NULL CHECK (typeof(nightly_cents) = 'integer' AND nightly_cents >= 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]')
    );
    CREATE TABLE payments (
      payment_id INTEGER PRIMARY KEY,
      payment_reference TEXT NOT NULL UNIQUE,
      reservation_id INTEGER NOT NULL REFERENCES reservations(reservation_id),
      amount_cents INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer' AND amount_cents > 0),
      currency TEXT NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
      status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
      created_at TEXT NOT NULL
    );
    CREATE INDEX accommodations_destination ON accommodations(destination_id);
    CREATE INDEX room_types_accommodation ON room_types(accommodation_id);
    CREATE INDEX reservations_traveler ON reservations(traveler_id);
    CREATE INDEX reservation_rooms_reservation ON reservation_rooms(reservation_id);
    CREATE INDEX reservation_rooms_inventory ON reservation_rooms(room_type_id, check_in, check_out);
    CREATE INDEX payments_reservation ON payments(reservation_id);
  `;
  const seedRows = {
    destinations: [
      [1, "Demo Coast", "US"], [2, "Demo Mountains", "FR"], [3, "Demo Lake", "US"],
    ],
    accommodations: [
      [1, "STAY-001", 1, "Demo Seaside Hotel", "active"],
      [2, "STAY-002", 2, "Demo Mountain Lodge", "active"],
      [3, "STAY-003", 3, "Demo Lake Inn", "inactive"],
    ],
    room_types: [
      [1, 1, "Double", 3, 12000, "USD"],
      [2, 1, "Suite", 2, 20000, "USD"],
      [3, 2, "Cabin", 4, 15000, "EUR"],
    ],
    travelers: [
      [1, "TRAV-001", "Demo Traveler A"], [2, "TRAV-002", "Demo Traveler B"],
      [3, "TRAV-003", "Demo Traveler C"], [4, "TRAV-004", "Demo Traveler D"],
    ],
    reservations: [
      [1, "RES-001", 1, "confirmed", "2025-01-01T10:00:00Z"],
      [2, "RES-002", 2, "pending", "2025-01-02T10:00:00Z"],
      [3, "RES-003", 3, "cancelled", "2025-01-03T10:00:00Z"],
    ],
    reservation_rooms: [
      [1, 1, 1, "Double", "2025-07-01", "2025-07-04", 1, 10000, "USD"],
      [2, 1, 2, "Suite", "2025-07-01", "2025-07-03", 1, 20000, "USD"],
      [3, 2, 1, "Double", "2025-07-02", "2025-07-05", 1, 12000, "USD"],
      [4, 3, 1, "Double", "2025-07-01", "2025-07-04", 1, 12000, "USD"],
    ],
    payments: [
      [1, "PAY-001", 1, 70000, "USD", "paid", "2025-01-01T10:05:00Z"],
      [2, "PAY-002", 2, 36000, "USD", "failed", "2025-01-02T10:05:00Z"],
      [3, "PAY-003", 2, 36000, "USD", "pending", "2025-01-02T10:10:00Z"],
      [4, "PAY-004", 3, 36000, "USD", "refunded", "2025-01-04T10:00:00Z"],
    ],
  };
  const examples = [
    ["Reservations and travelers", `SELECT r.reservation_reference, t.display_name, r.status
FROM reservations r JOIN travelers t ON t.traveler_id = r.traveler_id
ORDER BY r.reservation_id;`],
    ["Travelers without reservations", `SELECT t.traveler_reference, t.display_name
FROM travelers t LEFT JOIN reservations r ON r.traveler_id = t.traveler_id
WHERE r.reservation_id IS NULL ORDER BY t.traveler_id;`],
    ["Room availability on 2025-07-02", `SELECT a.accommodation_name, rt.room_name, rt.total_rooms,
       COALESCE(SUM(CASE WHEN r.status IN ('pending', 'confirmed')
                         AND rr.check_in <= '2025-07-02' AND rr.check_out > '2025-07-02'
                         THEN rr.quantity ELSE 0 END), 0) AS reserved_rooms,
       rt.total_rooms - COALESCE(SUM(CASE WHEN r.status IN ('pending', 'confirmed')
                         AND rr.check_in <= '2025-07-02' AND rr.check_out > '2025-07-02'
                         THEN rr.quantity ELSE 0 END), 0) AS available_rooms
FROM room_types rt JOIN accommodations a ON a.accommodation_id = rt.accommodation_id
LEFT JOIN reservation_rooms rr ON rr.room_type_id = rt.room_type_id
LEFT JOIN reservations r ON r.reservation_id = rr.reservation_id
WHERE a.status = 'active'
GROUP BY rt.room_type_id ORDER BY rt.room_type_id;`],
    ["Booked room totals", `SELECT r.reservation_reference, rr.currency,
       SUM(rr.quantity * rr.nightly_cents * CAST(julianday(rr.check_out) - julianday(rr.check_in) AS INTEGER)) AS room_total_cents
FROM reservations r JOIN reservation_rooms rr ON rr.reservation_id = r.reservation_id
WHERE r.status IN ('pending', 'confirmed')
GROUP BY r.reservation_id, rr.currency ORDER BY r.reservation_id, rr.currency;`],
    ["Paid amounts by currency", `SELECT currency, SUM(amount_cents) AS paid_cents
FROM payments WHERE status = 'paid' GROUP BY currency;`],
    ["Historical versus current room prices", `SELECT r.reservation_reference, rr.room_name_snapshot,
       rr.currency, rr.nightly_cents AS booked_cents, rt.currency AS current_currency,
       rt.nightly_cents AS current_cents
FROM reservation_rooms rr JOIN reservations r ON r.reservation_id = rr.reservation_id
JOIN room_types rt ON rt.room_type_id = rr.room_type_id
WHERE rr.nightly_cents <> rt.nightly_cents OR rr.currency <> rt.currency
ORDER BY rr.reservation_room_id;`],
  ];
  const joins = [
    ["INNER JOIN", "List accommodations with their destinations.",
      "SELECT a.accommodation_name, d.destination_name\nFROM accommodations a INNER JOIN destinations d ON d.destination_id = a.destination_id;"],
    ["LEFT JOIN (LEFT OUTER JOIN)", "Keep every traveler, including those without reservations.",
      "SELECT t.traveler_reference, r.reservation_reference\nFROM travelers t LEFT JOIN reservations r ON r.traveler_id = t.traveler_id;"],
    ["RIGHT OUTER JOIN", "Keep all destinations, even those without active accommodations.",
      "SELECT d.destination_name, a.accommodation_name\nFROM accommodations a RIGHT OUTER JOIN destinations d ON a.destination_id = d.destination_id AND a.status = 'active';"],
    ["FULL OUTER JOIN", "Keep every traveler and reservation; only confirmed reservations match.",
      "SELECT t.traveler_reference, r.reservation_reference, r.status\nFROM travelers t FULL OUTER JOIN reservations r ON r.traveler_id = t.traveler_id AND r.status = 'confirmed';"],
  ];
  return { schemaSql, seedRows, examples, joins };
});
