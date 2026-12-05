const test = require("node:test");
const assert = require("node:assert/strict");
const initSqlJs = require("sql.js");
const initBundledSqlJs = require("../site/vendor/sql.js/sql-wasm.js");
const { buildSelect } = require("../site/select-builder.js");

const query = {
  table: "customers",
  columns: [
    { table: "customers", column: "name" },
    { table: "accounts", column: "balance" },
  ],
  join: { table: "accounts", type: "INNER", leftColumn: "id", rightColumn: "customer_id" },
  where: "",
  order: "customers.id",
  limit: "",
};

test("joined selections execute with qualified columns and respect join type", async () => {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  try {
    db.run(`
      CREATE TABLE customers (id INTEGER, name TEXT);
      CREATE TABLE accounts (customer_id INTEGER, balance INTEGER);
      INSERT INTO customers VALUES (1, 'Alice'), (2, 'Bob');
      INSERT INTO accounts VALUES (1, 100);
    `);
    assert.deepEqual(db.exec(buildSelect(query))[0].values, [["Alice", 100]]);
    const leftJoin = { ...query, join: { ...query.join, type: "LEFT" } };
    assert.deepEqual(db.exec(buildSelect(leftJoin))[0].values, [["Alice", 100], ["Bob", null]]);
  } finally {
    db.close();
  }
});

test("join requires both matching columns", () => {
  assert.throws(
    () => buildSelect({ ...query, join: { ...query.join, leftColumn: "" } }),
    /Choose a matching column/
  );
  assert.throws(
    () => buildSelect({ ...query, join: { ...query.join, rightColumn: "" } }),
    /Choose a matching column/
  );
});

test("right and full outer joins retain unmatched rows from the appropriate tables", async () => {
  const SQL = await initBundledSqlJs();
  const db = new SQL.Database();
  try {
    db.run(`
      CREATE TABLE customers (id INTEGER, name TEXT);
      CREATE TABLE accounts (customer_id INTEGER, balance INTEGER);
      INSERT INTO customers VALUES (1, 'Alice'), (2, 'Bob');
      INSERT INTO accounts VALUES (1, 100), (3, 300);
    `);
    const outerQuery = { ...query, order: "accounts.balance, customers.id" };
    const rightJoin = { ...outerQuery, join: { ...query.join, type: "RIGHT OUTER" } };
    const fullJoin = { ...outerQuery, join: { ...query.join, type: "FULL OUTER" } };
    assert.deepEqual(db.exec(buildSelect(rightJoin))[0].values, [["Alice", 100], [null, 300]]);
    assert.deepEqual(db.exec(buildSelect(fullJoin))[0].values, [["Bob", null], ["Alice", 100], [null, 300]]);
  } finally {
    db.close();
  }
});

test("single-table SELECT preserves existing builder output", () => {
  assert.equal(buildSelect({
    table: "customers",
    columns: [{ table: "customers", column: "name" }],
    join: null,
    where: "id > 1",
    order: "name",
    limit: "10",
  }), "SELECT name\nFROM customers\nWHERE id > 1\nORDER BY name\nLIMIT 10;");
});

test("join quotes unusual identifiers and allows selecting all columns", () => {
  assert.equal(buildSelect({
    table: "bank customers",
    columns: [],
    join: { table: 'account"data', type: "LEFT", leftColumn: "customer id", rightColumn: "owner id" },
    where: "",
    order: "",
    limit: "",
  }), 'SELECT *\nFROM "bank customers"\nLEFT JOIN "account""data" ON "bank customers"."customer id" = "account""data"."owner id";');
});
