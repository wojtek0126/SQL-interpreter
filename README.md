# SQL Interpreter

## SQL Workbench modes

A static, browser-only SQL learning demo with mock banking, e-commerce,
online gambling, hospital, gym, holiday booking, dropship warehouse, hotel,
funeral home, online appointment booking, restaurant and vending machine testing databases. It runs
SQLite in WebAssembly and is designed to deploy to GitHub Pages; no Python
server, database service, account, or external runtime CDN is needed.

## Features

- A **Workbench** selector switches between all twelve modes without
  sharing data. Bank retains its five pre-filled tables: `branches`, `customers`,
  `accounts`, `transactions`, and `loans`
- E-commerce has eight pre-filled tables: `customers`, `categories`, `products`,
  `inventory`, `orders`, `order_items`, `payments`, and `shipments`
- Online gambling has eight pre-filled tables: `players`, `wallets`, `games`,
  `rounds`, `bets`, `settlements`, `wallet_entries`, and `player_controls`
- Hospital has eight pre-filled tables: `departments`, `providers`, `patients`,
  `appointments`, `encounters`, `diagnosis_codes`, `encounter_diagnoses`, and
  `medication_orders`
- Gym has nine pre-filled tables: `members`, `trainers`, `membership_plans`,
  `memberships`, `classes`, `class_sessions`, `bookings`, `visits`, and `payments`
- Holidays has seven pre-filled tables: `destinations`, `accommodations`,
  `room_types`, `travelers`, `reservations`, `reservation_rooms`, and `payments`
- Dropship Warehouse has eight pre-filled tables: `suppliers`, `warehouses`,
  `products`, `inventory`, `customers`, `orders`, `order_items`, and `shipments`
- Hotel has twelve pre-filled tables: `hotels`, `warehouses`, `suppliers`,
  `supplies`, `inventory`, `purchase_orders`, `purchase_items`, `stock_movements`,
  `customers`, `guests`, `reservations`, and `reservation_guests`
- Funeral Home has seven pre-filled tables: `funeral_homes`, `clients`, `deceased`,
  `cases`, `services`, `case_services`, and `payments`
- Online Booking has six pre-filled tables: `providers`, `services`, `slots`,
  `customers`, `bookings`, and `payments`
- Restaurant has six pre-filled tables: `dining_tables`, `menu_items`, `customers`,
  `orders`, `order_items`, and `payments`
- Vending machine testing has six pre-filled tables: `machines`, `products`,
  `inventory`, `transactions`, `request_attempts`, and `stock_movements`
- SQL editor with result tables, Ctrl+Enter execution, sample queries, and a
  query builder for `SELECT`, `INSERT`, `UPDATE`, and `DELETE`
- The SELECT builder can join one additional table using INNER, LEFT,
  RIGHT OUTER, or FULL OUTER JOIN;
  choose the matching columns and optionally select columns from either table.
  Qualify ambiguous column names in WHERE and ORDER BY (for example,
  `customers.customer_id`)
  RIGHT OUTER JOIN keeps all rows from the joined table; FULL OUTER JOIN keeps
  all rows from both tables. Unmatched columns appear as `NULL`.
- Schema browser and admin demo reset button (resets only the selected mode)
- A join knowledge section beneath the SQL editor with mode-specific examples for
  each available join type
- A role switch that gives the regular-user demo `SELECT` access and the
  admin demo `SELECT`, `INSERT`, `UPDATE`, and `DELETE` access

Each database is created in the visitor's browser. Changes are saved in that
browser's local storage and remain across page reloads and browser restarts on
the same device. Switching modes preserves edits, clears the SQL editor and
builder filters, and loads the selected schema, queries and join lessons. The
role remains selected. The page initially opens in Bank mode.

The admin reset button restores the selected mode's sample data and removes
only its saved copy. Existing Bank databases continue using
`bank-sql-workbench-db-v1`; E-commerce uses `ecommerce-sql-workbench-db-v1`,
Online gambling uses `gambling-sql-workbench-db-v1`, Hospital uses
`hospital-sql-workbench-db-v1`, Gym uses `gym-sql-workbench-db-v1`,
Holidays uses `holidays-sql-workbench-db-v1`, Dropship Warehouse uses
`dropship-sql-workbench-db-v1`, Hotel uses the previous Hotel Warehouse key
`hotel-warehouse-sql-workbench-db-v1`, Funeral Home uses
`funeral-sql-workbench-db-v1`, Online Booking uses `booking-sql-workbench-db-v1`,
Restaurant uses `restaurant-sql-workbench-db-v1`, and Vending machine testing
uses `vending-sql-workbench-db-v1`.

## Vending machine testing model and learning scenarios

The fictional dataset separates HTTP request attempts from transactions and
stock movements. The interview examples count transaction `TX-1042` and verify
that product `GLOVES` in `M-001` has stock 9. Three identical 200 responses
are recorded for that transaction. The count returns zero for a missing ID;
the stock check explicitly fails if the inventory row is missing.

Other examples examine retries with conflicting payloads, successful responses
without completed transactions, low stock, ledger discrepancies, completed
transactions without matching dispenses and machines needing attention.
Transaction IDs are primary keys, so a count of one establishes presence but
does not prove a single physical dispense. Stock reconciliation assumes a
complete ledger starting at zero with opening balances; an absent movement
is treated as zero, not proof of actual physical stock.

**This is an offline SQL learning model, not a vending service.** Edits do not
automatically update stock or movements, dispense products, enforce business
workflows or guarantee idempotency across services. Real systems need atomic
updates, concurrency control and physical/device reconciliation. Timestamps
are fictional; do not enter real data.

## Online Booking model and learning scenarios

The fictional appointment dataset separates providers and services from
time slots, customers, bookings and payment attempts. Bookings snapshot the
service name, price and currency. Prices and payments use integer minor units
and explicit currencies. Examples show slot availability, customers without
bookings, provider schedules, paid amounts and historical prices.

Availability counts pending, confirmed and completed bookings, excluding
cancelled ones; slot status is used without filtering by the current time.
The unique slot/customer pair also prevents rebooking that same pair after
cancellation. Paid amounts are not net revenue and do not subtract refunds.
Aggregate bookings separately from payment attempts to avoid multiplying counts.

**This is an offline SQL learning model, not a booking service.** Edits do not
enforce capacity, prevent overlapping appointments, validate time formats,
process payments, enforce immutable snapshots or provide privacy controls.
Timestamp ordering assumes consistently formatted UTC timestamps. Real systems
need atomic allocation, validation, payment reconciliation and privacy
protections. Do not enter real customer or payment information.

## Restaurant model and learning scenarios

The fictional dataset separates dining tables, menu items and customers from
orders, food lines and payment attempts. A null table denotes takeaway; order
lines snapshot item name, price and currency. Examples show food totals,
customers without orders, open orders, paid amounts and historical prices.
Totals group by currency and exclude cancelled orders and lines, tax and tips.
Paid amounts are not net revenue and do not subtract refunds. Aggregate food
lines and payment attempts separately to avoid multiplying totals.

**This is an offline SQL learning model, not a restaurant service.** Edits do
not enforce table capacity, availability, inventory, food safety, payment
processing, immutable snapshots or privacy. Real systems need validation,
reconciliation and privacy protections. Do not enter real customer or payment
information.

## Funeral Home model and learning scenarios

The fictional dataset separates funeral homes, arranging clients and deceased
people from cases, service catalog entries, case service selections and payment
attempts. A case refers to one client, one person and one home; the simplified
model allows one case per person. Service selections snapshot the service name,
unit price and currency. Prices and payments use integer minor units and explicit
currencies. Unique references, foreign keys, checks and indexes illustrate
relational integrity.

The catalog includes fictional caskets, grave stones and grave digging, with
sample case selections and queries. Existing Funeral Home saves gain these
catalog entries once when opened; an existing entry with the same reference is
preserved. Existing cases are not changed. Resetting restores all sample data.

Examples show open cases, clients without cases, cases without non-cancelled
services, planned services with scheduled times, service totals, paid amounts
and historical prices. Open and planned refer to stored statuses, not current
dates. Service totals exclude cancelled cases and selections, and do not include
taxes or additional fees. Paid amounts are not net revenue and do not subtract
refunded entries. Aggregate services and payments separately to avoid multiplying
totals when a case has several of each.

**This is an offline SQL learning model, not a funeral management service.**
SQL edits do not enforce legal or consent requirements, service scheduling,
payment processing, immutable snapshots, workflow transitions, privacy or
access control. Real systems need appropriate authorization, security,
regulatory safeguards and payment reconciliation. Do not enter real personal,
financial or other sensitive information.

## Hotel model and learning scenarios

The guest model separates booking customers from guests: one customer books a
reservation at a hotel, and multiple guests can be linked to it. Examples list
checked-in guests, customers and their reservations, customers and guests
without reservations, and guest counts. Checked-in means the stored status,
not the current date. Seed dates are fictional ISO dates; the ordering check
does not validate their format or calendar validity.

Existing Hotel Warehouse saves migrate in place when the mode is opened,
preserving warehouse data and adding fictional customers and guests. Sample
reservations are added only for original, unchanged sample hotels; if those
hotels have been changed or deleted, related sample reservations are omitted.
Resetting the Hotel mode restores the complete new dataset.

The fictional dataset separates hotels and storage locations from suppliers,
supplies, inventory snapshots, purchase orders, purchase lines and stock
movements. Purchase lines snapshot supply name, unit cost and currency; costs
use integer minor units. A receipt can be split across movements and must
refer to the same inventory item as its purchase line. Composite foreign keys
also keep purchase orders and their inventory lines in the same warehouse.
Unique references, checks and indexes illustrate relational integrity.

Examples show reorder alerts, active supplies without inventory, outstanding
purchase quantities, purchase totals by currency, supplies issued and suppliers
without orders. Outstanding quantities count receipt movements on ordered lines;
purchase totals exclude taxes and shipping. Aggregate receipts separately from
purchase lines to avoid multiplying order totals.

**This is an offline SQL learning model, not a hotel or warehouse management service.**
Inventory is an independent snapshot, and the sample movements are not a
complete ledger for rebuilding balances. SQL edits do not automatically update
stock, prevent over-receipt or negative logical balances, enforce purchasing
workflow, guarantee immutable snapshots, enforce room availability or provide
access control. Real systems need atomic stock and booking updates,
reconciliation, authorization, privacy and audit controls. Do not enter real
guest, customer, supplier or other personal information.

## Dropship Warehouse model and learning scenarios

The fictional dataset separates suppliers and their warehouses from products,
supplier-reported warehouse stock, customers, orders, order lines and shipments.
Multiple suppliers can stock the same product. Shipments refer to a single order
line and a warehouse inventory record for the same product, allowing split
fulfillment. Order lines snapshot the SKU, name, unit price and currency.
Prices and supplier costs use integer minor units and explicit currencies.
Foreign keys, unique references, checks and indexes illustrate data integrity.

Examples show warehouse stock, active products without active supplier stock,
assigned and unassigned order quantities, merchandise totals, customers without
orders and historical prices. Assigned quantities include pending, shipped and
delivered shipments, not cancelled shipments; they are not a count of delivered
units. Order totals exclude shipping, taxes, returns and payments. Aggregate
shipments separately before calculating order totals to avoid multiplying lines.

**This is an offline SQL learning model, not a warehouse management service.**
Inventory is a snapshot, potentially stale; direct edits do not sync suppliers,
reserve or decrement stock, prevent over-fulfillment, enforce order or shipment
workflow transitions, validate currency reconciliation, or protect personal
data. Production systems need authenticated supplier integration, atomic stock
allocation, reconciliation and privacy controls. Do not enter real customer
or payment information.

## Holidays model and learning scenarios

The fictional travel dataset separates destinations, accommodations and room
types from travelers, reservations, reserved room lines and payment attempts.
Each reserved line snapshots the room name, nightly price and currency. Prices
and payments use integer minor units with an explicit currency; totals are
grouped by currency. Foreign keys, unique references, status checks and
indexes illustrate relational integrity.

Examples show reservations, travelers without reservations, availability on
a fixed sample date, room totals, paid amounts and historical prices.
Availability counts pending and confirmed room quantities, excludes cancelled
reservations and treats check-out as exclusive. Room totals use the number of
nights and exclude taxes and fees. Paid amounts are not net revenue and do not
subtract refunded entries. Aggregate room lines and payments separately to
avoid multiplying totals when a reservation has several of each.

**This is an offline SQL learning model, not a travel booking service.**
SQL edits do not enforce inventory, prevent overbooking, validate calendar dates,
reconcile currencies or payments, enforce immutable snapshots, or protect
personal data. Date ordering assumes ISO-formatted dates; it does not validate
their format or calendar validity. Real systems need server-side validation,
atomic inventory allocation, payment reconciliation and privacy protections.
Do not enter real traveler or payment information.

## Gym model and learning scenarios

The fictional dataset separates members and trainers from membership plans,
individual memberships, classes, sessions, bookings, visits and payment
attempts. Memberships snapshot the plan name, price and currency so later plan
changes do not alter historical purchases. Prices and payments use integer
minor units and explicit currencies; totals are grouped by currency. Unique
references, foreign keys, status checks and indexes illustrate data integrity.
Seeded timestamps use UTC and dates use ISO format.

Examples cover active memberships, members without memberships, scheduled
session availability, visits per member, paid amounts by currency and
historical prices. Availability counts booked and attended reservations while
excluding cancelled bookings. Booking and payment records are separate
one-to-many relationships; aggregate them separately to avoid multiplying totals.
The active-membership example uses the stored status, not the current date.
Paid amounts are not net revenue and do not subtract refunded entries.

**This is an offline SQL learning model, not a gym management service.**
Direct edits do not enforce class capacity, membership eligibility, scheduling
conflicts, payment processing, plan duration or historical immutability.
Date ordering checks do not validate date formats or calendar validity.
Production systems need server-side validation, atomic booking and concurrency
control, payment reconciliation and appropriate privacy protections. Do not
enter real personal, payment or health information.

## Hospital model and learning scenarios

The fictional dataset separates patients, providers and departments from
appointments and encounters. Appointments represent scheduled visits;
encounters represent actual care events and can be unplanned. A linking table
allows multiple diagnosis codes per encounter. Medication orders refer to an
encounter and ordering provider. Identifiers, foreign keys, status checks and
indexes illustrate basic relational integrity; the seeded timestamps use a
consistent UTC format for sorting.

Examples cover provider schedules, patients without encounters, encounters in
progress, diagnosis counts, open medication orders and encounter counts by
department. One-to-many joins can multiply rows; aggregate related tables
separately before combining totals.

**This is an offline SQL learning model, not an electronic health record.**
All patients, diagnoses, medications and other records are fictional. Do not
enter real patient information or use this demo for medical decisions. It does
not enforce clinical workflows, patient consent, privacy, access control,
appointment conflicts, matching of linked patient/provider records, or
regulatory compliance. Its browser-local storage and role switch are not
appropriate for protected health information.

## Online gambling model and learning scenarios

The fictional dataset separates players, currency-specific wallets, games,
rounds, bets, settlement outcomes and wallet entries. A bet without a settlement
is pending. Entries record positive integer minor-unit amounts and an explicit
credit/debit direction; examples derive balances from entries and group
settlements by currency rather than adding different currencies. Reconciliation
aggregates payout entries per bet before comparing them with settlements.

Unique references, foreign keys, checks and indexes illustrate basic integrity.
Player controls include a daily deposit limit with a currency and a
self-exclusion-until timestamp. Other example queries show pending bets,
verification states and games without bets. Records and identifiers are fictional;
do not enter real personal or payment information.

**This is an offline SQL learning model, not an actual gambling system.** The
demo does not process payments or wagers, enforce age or identity checks,
deposit limits or self-exclusion, prevent negative balances, automatically
create matching ledger entries, or enforce lifecycle transitions. Direct SQL
edits can make related records inconsistent. Real regulated systems need
transactional, tamper-resistant ledgers, concurrency control, server-side
safeguards, auditing, and jurisdiction-specific legal and compliance review.

## E-commerce model and learning scenarios

The model follows common relational commerce patterns:

- Customer and product records are separate from orders, line items, payment
  attempts and shipments, with foreign keys and indexed lookup columns.
- Prices, taxes, discounts, shipping and payment amounts use **integer minor
  units**, not floating-point money. The seeded currency is USD, so 100 cents
  means USD 1.00. Aggregate by currency; real applications must also account
  for currencies with different minor-unit precision.
- Order lines keep the purchased SKU, product name and unit price as historical
  snapshots. Orders keep a shipping-name/address snapshot. Changing catalog
  prices does not change historical order totals.
- Inventory separates on-hand from reserved quantities. Available stock is
  `on_hand - reserved`; constraints reject negative quantities and reservations
  larger than stock.
- Unique SKUs, order numbers, payment provider references, checkout idempotency
  keys and tracking numbers prevent duplicate identifiers. Payment attempts
  are separate rows, including a failed attempt followed by a successful retry.
  No card numbers or credentials are stored.
- Status checks restrict the allowed values for orders, payments and shipments.
  Parent rows with dependent records cannot be deleted while foreign keys are enabled.

Examples cover customers without orders, low available stock, order totals
including discounts/tax/shipping, captured payments grouped by currency, paid
orders awaiting shipment, historical versus current prices, and reconciliation.
Reconciliation aggregates line items and payment attempts separately to avoid
double-counting from one-to-many joins.

This is a SQL learning model, **not production checkout logic**. Editor writes
do not automatically reserve stock, capture/refund payments, calculate taxes,
enforce status transitions, or update related rows. Production services need
atomic checkout transactions, concurrent stock-reservation control, server-side
validation, immutable purchase records, and idempotent provider-webhook handling.
The demo accepts one SQL statement at a time, so it does not offer a multi-step
checkout transaction. All identities and addresses are fictional.

## Run locally

Open `site/index.html` from a local static web server. The SQLite WebAssembly
runtime is bundled in `site/vendor/sql.js/`, so the demo makes no external
network requests. For example:

```bash
python -m http.server 8000 --directory site
```

Then open <http://127.0.0.1:8000>.

## Deploy to GitHub Pages

The workflow at `.github/workflows/pages.yml` publishes the `site/` directory
to GitHub Pages on pushes to `main` and on manual workflow dispatch.

1. In the repository's **Settings → Pages**, set the build and deployment
   source to **GitHub Actions**.
2. Push the site and workflow to `main`, or run **Deploy static demo to GitHub
   Pages** from the Actions tab.
3. Open the Pages URL shown in the completed workflow.

## Demo role limitations

This is deliberately a client-only learning demo, not an authenticated or
secure database application. The role switch and SQL checks run in JavaScript;
visitors can change them using browser developer tools. Never use it to protect
real data. Saved data stays in local browser storage and is not sent to a
server. It permits only a single `SELECT`/`INSERT`/`UPDATE`/`DELETE` statement
(according to the selected demo role), caps displayed output at 500 rows, and
disables schema changes and other command types.

## Tests

The SQL policy, query builder, browser persistence, data constraints and sample
queries have Node.js tests:

```bash
npm ci
npm test
```

The `sql.js` WebAssembly runtime is vendored under its MIT license in
`site/vendor/sql.js/`.
