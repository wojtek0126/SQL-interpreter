(function () {
  "use strict";

  const MAX_ROWS = 500;
  const schemaSql = `
    PRAGMA foreign_keys = ON;
    CREATE TABLE branches (
      branch_id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL,
      opened_on TEXT NOT NULL
    );
    CREATE TABLE customers (
      customer_id INTEGER PRIMARY KEY, first_name TEXT NOT NULL, last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE, birth_date TEXT NOT NULL,
      branch_id INTEGER NOT NULL REFERENCES branches(branch_id)
    );
    CREATE TABLE accounts (
      account_id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
      account_type TEXT NOT NULL CHECK (account_type IN ('checking', 'savings', 'business')),
      currency TEXT NOT NULL DEFAULT 'USD', balance NUMERIC NOT NULL DEFAULT 0,
      opened_on TEXT NOT NULL
    );
    CREATE TABLE transactions (
      transaction_id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(account_id),
      tx_type TEXT NOT NULL CHECK (tx_type IN ('deposit', 'withdrawal', 'transfer_in', 'transfer_out', 'fee')),
      amount NUMERIC NOT NULL CHECK (amount > 0), tx_date TEXT NOT NULL, description TEXT
    );
    CREATE TABLE loans (
      loan_id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
      principal NUMERIC NOT NULL CHECK (principal > 0), interest_rate NUMERIC NOT NULL,
      start_date TEXT NOT NULL, term_months INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active', 'paid', 'defaulted'))
    );
  `;
  const seedRows = {
    branches: [
      [1, "Downtown", "New York", "2001-03-15"],
      [2, "Riverside", "Chicago", "2008-07-01"],
      [3, "Harbor", "San Francisco", "2015-11-20"],
    ],
    customers: [
      [1, "Alice", "Johnson", "alice.johnson@example.com", "1985-04-12", 1],
      [2, "Bob", "Smith", "bob.smith@example.com", "1979-09-30", 1],
      [3, "Carla", "Diaz", "carla.diaz@example.com", "1992-01-05", 2],
      [4, "David", "Kim", "david.kim@example.com", "1988-12-19", 2],
      [5, "Eva", "Novak", "eva.novak@example.com", "1995-06-23", 3],
      [6, "Frank", "Miller", "frank.miller@example.com", "1970-02-14", 3],
      [7, "Grace", "Lee", "grace.lee@example.com", "2000-08-08", 1],
      [8, "Henry", "Brown", "henry.brown@example.com", "1983-11-02", 2],
    ],
    accounts: [
      [101, 1, "checking", "USD", 2500, "2015-05-01"],
      [102, 1, "savings", "USD", 15000, "2016-01-10"],
      [103, 2, "checking", "USD", 820.5, "2012-03-22"],
      [104, 3, "checking", "USD", 4300.75, "2019-07-14"],
      [105, 3, "savings", "EUR", 9100, "2020-02-02"],
      [106, 4, "business", "USD", 52000, "2018-10-30"],
      [107, 5, "checking", "USD", 150.25, "2021-04-18"],
      [108, 6, "savings", "USD", 78000, "2010-06-06"],
      [109, 6, "checking", "USD", 3200, "2010-06-06"],
      [110, 7, "checking", "USD", 640, "2022-09-01"],
      [111, 8, "business", "USD", 23500, "2017-12-12"],
      [112, 8, "savings", "USD", 5000, "2019-03-03"],
    ],
    transactions: [
      [1, 101, "deposit", 1200, "2024-01-03", "Salary"],
      [2, 101, "withdrawal", 200, "2024-01-05", "ATM withdrawal"],
      [3, 102, "deposit", 500, "2024-01-06", "Monthly savings"],
      [4, 103, "fee", 5, "2024-01-07", "Account maintenance fee"],
      [5, 104, "deposit", 3100, "2024-01-08", "Salary"],
      [6, 104, "transfer_out", 1000, "2024-01-09", "Transfer to savings"],
      [7, 105, "transfer_in", 1000, "2024-01-09", "Transfer from checking"],
      [8, 106, "deposit", 12500, "2024-01-10", "Client payment"],
      [9, 106, "withdrawal", 4300, "2024-01-12", "Supplier invoice"],
      [10, 107, "deposit", 300, "2024-01-12", "Cash deposit"],
      [11, 107, "withdrawal", 150, "2024-01-14", "Groceries"],
      [12, 108, "deposit", 2000, "2024-01-15", "Dividend"],
      [13, 109, "withdrawal", 750, "2024-01-16", "Rent"],
      [14, 110, "deposit", 900, "2024-01-17", "Salary"],
      [15, 110, "withdrawal", 260, "2024-01-18", "Utilities"],
      [16, 111, "deposit", 8000, "2024-01-19", "Client payment"],
      [17, 111, "fee", 25, "2024-01-20", "Wire transfer fee"],
      [18, 112, "deposit", 1000, "2024-01-21", "Monthly savings"],
      [19, 101, "withdrawal", 89.99, "2024-01-22", "Online purchase"],
      [20, 103, "deposit", 450, "2024-01-23", "Refund"],
    ],
    loans: [
      [1, 1, 250000, 4.25, "2018-06-01", 360, "active"],
      [2, 3, 18000, 6.1, "2021-03-15", 60, "active"],
      [3, 4, 75000, 5.5, "2019-01-10", 120, "active"],
      [4, 6, 12000, 7, "2012-05-05", 48, "paid"],
      [5, 8, 30000, 8.25, "2020-08-20", 72, "defaulted"],
    ],
  };
  const examples = [
    ["All customers", "SELECT * FROM customers;"],
    ["Total balance per customer", `SELECT c.first_name, c.last_name, SUM(a.balance) AS total_balance
FROM customers c
JOIN accounts a ON a.customer_id = c.customer_id
GROUP BY c.customer_id
ORDER BY total_balance DESC;`],
    ["Accounts per branch", `SELECT b.name AS branch, COUNT(a.account_id) AS accounts
FROM branches b
JOIN customers c ON c.branch_id = b.branch_id
JOIN accounts a ON a.customer_id = c.customer_id
GROUP BY b.branch_id;`],
    ["Recent withdrawals", `SELECT * FROM transactions
WHERE tx_type = 'withdrawal'
ORDER BY tx_date DESC;`],
    ["Active loans", "SELECT * FROM loans WHERE status = 'active';"],
  ];

  const workbench = document.getElementById("workbench");
  const roleSelect = document.getElementById("role");
  const roleBadge = document.getElementById("role-badge");
  const sqlBox = document.getElementById("sql");
  const statusBox = document.getElementById("status");
  const resultsBox = document.getElementById("results");
  const runButton = document.getElementById("run");
  const opSelect = document.getElementById("b-op");
  const tableSelect = document.getElementById("b-table");
  const joinTableSelect = document.getElementById("b-join-table");
  const joinLeftSelect = document.getElementById("b-join-left");
  const joinRightSelect = document.getElementById("b-join-right");
  const columnsBox = document.getElementById("b-columns");
  const modeSelect = document.getElementById("mode");
  const resetButton = document.getElementById("reset-db");
  const joinGuide = document.querySelector(".join-guide");
  const bankJoinGuide = joinGuide.cloneNode(true);
  const storageKeys = {
    bank: "bank-sql-workbench-db-v1",
    ecommerce: "ecommerce-sql-workbench-db-v1",
    gambling: "gambling-sql-workbench-db-v1",
    hospital: "hospital-sql-workbench-db-v1",
    gym: "gym-sql-workbench-db-v1",
    holidays: "holidays-sql-workbench-db-v1",
    dropship: "dropship-sql-workbench-db-v1",
    hotelWarehouse: "hotel-warehouse-sql-workbench-db-v1",
    funeral: "funeral-sql-workbench-db-v1",
    booking: "booking-sql-workbench-db-v1",
    restaurant: "restaurant-sql-workbench-db-v1",
    vending: "vending-sql-workbench-db-v1",
  };
  const datasets = {
    bank: { schemaSql, seedRows, examples },
    ecommerce: EcommerceDataset,
    gambling: GamblingDataset,
    hospital: HospitalDataset,
    gym: GymDataset,
    holidays: HolidaysDataset,
    dropship: DropshipDataset,
    hotelWarehouse: HotelWarehouseDataset,
    funeral: FuneralDataset,
    booking: BookingDataset,
    restaurant: RestaurantDataset,
    vending: VendingDataset,
  };
  let mode = "bank";
  let db;
  let tables = [];

  function makeDatabase(selectedMode = mode) {
    const dataset = datasets[selectedMode];
    const database = new SQL.Database();
    try {
      database.run(dataset.schemaSql);
      for (const [table, rows] of Object.entries(dataset.seedRows)) {
        const placeholders = rows[0].map(() => "?").join(", ");
        const statement = database.prepare(`INSERT INTO ${table} VALUES (${placeholders})`);
        try {
          rows.forEach((row) => statement.run(row));
        } finally {
          statement.free();
        }
      }
      return database;
    } catch (error) {
      database.close();
      throw error;
    }
  }

  function saveDatabase() {
    try {
      DatabaseStorage.save(db, window.localStorage, storageKeys[mode]);
    } finally {
      // sql.js export reopens the database and resets connection pragmas.
      db.run("PRAGMA foreign_keys = ON");
    }
  }

  function loadDatabase(selectedMode) {
    const database = DatabaseStorage.load(
      SQL, window.localStorage, () => makeDatabase(selectedMode), storageKeys[selectedMode]
    );
    try {
      database.run("PRAGMA foreign_keys = ON");
      let migrated = selectedMode === "hotelWarehouse" && HotelWarehouseDataset.migrate(database);
      const names = database.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")[0];
      const expected = Object.keys(datasets[selectedMode].seedRows);
      if (!names || names.values.length !== expected.length ||
          !expected.every((name) => names.values.some(([saved]) => saved === name))) {
        throw new Error("Saved database does not match this workbench's schema.");
      }
      if (selectedMode === "funeral") migrated = FuneralDataset.migrate(database);
      if (migrated) {
        try {
          DatabaseStorage.save(database, window.localStorage, storageKeys[selectedMode]);
        } finally {
          database.run("PRAGMA foreign_keys = ON");
        }
      }
      return database;
    } catch (error) {
      database.close();
      throw error;
    }
  }

  function showStatus(message, kind) {
    statusBox.hidden = false;
    statusBox.className = "alert alert-" + kind;
    statusBox.textContent = message;
  }

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function valueForDisplay(value) {
    if (value instanceof Uint8Array) {
      return "x'" + Array.from(value, (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase() + "'";
    }
    if (typeof value === "number" && !Number.isFinite(value)) return String(value);
    return value;
  }

  function renderResults(columns, rows) {
    resultsBox.replaceChildren();
    if (!columns.length) return;
    const table = el("table");
    const headRow = el("tr");
    columns.forEach((column) => headRow.appendChild(el("th", column)));
    table.appendChild(el("thead")).appendChild(headRow);
    const tbody = table.appendChild(el("tbody"));
    rows.forEach((row) => {
      const tr = el("tr");
      row.forEach((value) => {
        tr.appendChild(value === null ? el("td", "NULL", "null") : el("td", String(valueForDisplay(value))));
      });
      tbody.appendChild(tr);
    });
    resultsBox.appendChild(table);
  }

  function loadSchema() {
    const schema = db.exec(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid"
    );
    tables = schema[0].values.map(([name]) => {
      const escaped = name.replace(/"/g, '""');
      const info = db.exec(`PRAGMA table_info("${escaped}")`);
      return {
        name,
        columns: info[0].values.map((column) => ({
          name: column[1],
          type: column[2],
          primary_key: Boolean(column[5]),
        })),
      };
    });
    const box = document.getElementById("schema");
    box.replaceChildren();
    tables.forEach((table) => {
      const details = el("details");
      details.appendChild(el("summary", table.name));
      const list = el("ul");
      table.columns.forEach((column) => {
        const item = el("li");
        item.appendChild(el("span", column.name, column.primary_key ? "pk" : ""));
        item.appendChild(el("span", " " + (column.type || ""), "muted"));
        list.appendChild(item);
      });
      details.appendChild(list);
      box.appendChild(details);
    });
    const previous = tableSelect.value;
    tableSelect.replaceChildren();
    tables.forEach((table) => tableSelect.appendChild(new Option(table.name, table.name)));
    if (tables.some((table) => table.name === previous)) tableSelect.value = previous;
    updateJoinTables();
    renderBuilderColumns();
  }

  function currentTable() {
    return tables.find((table) => table.name === tableSelect.value);
  }

  function updateJoinTables() {
    const previous = joinTableSelect.value;
    joinTableSelect.replaceChildren(new Option("None", ""));
    tables.filter((table) => table.name !== tableSelect.value).forEach((table) =>
      joinTableSelect.appendChild(new Option(table.name, table.name))
    );
    if (tables.some((table) => table.name === previous && table.name !== tableSelect.value)) {
      joinTableSelect.value = previous;
    }
    updateJoinColumns();
  }

  function updateJoinColumns() {
    const joinedTable = tables.find((table) => table.name === joinTableSelect.value);
    for (const [select, table] of [[joinLeftSelect, currentTable()], [joinRightSelect, joinedTable]]) {
      const previous = select.value;
      select.replaceChildren(new Option("Choose a column", ""));
      if (table) table.columns.forEach((column) => select.appendChild(new Option(column.name, column.name)));
      if (table && table.columns.some((column) => column.name === previous)) select.value = previous;
    }
  }

  function renderBuilderColumns() {
    const operation = opSelect.value;
    const table = currentTable();
    const joinedTable = operation === "SELECT"
      ? tables.find((candidate) => candidate.name === joinTableSelect.value)
      : null;
    columnsBox.replaceChildren();
    document.getElementById("b-join-wrap").hidden = operation !== "SELECT";
    document.getElementById("b-join-type-wrap").hidden = !joinedTable;
    document.getElementById("b-join-columns").hidden = !joinedTable;
    document.getElementById("b-where-wrap").hidden = operation === "INSERT";
    document.getElementById("b-order-wrap").hidden = operation !== "SELECT";
    document.getElementById("b-limit-wrap").hidden = operation !== "SELECT";
    if (!table || operation === "DELETE") return;
    columnsBox.appendChild(el(
      "p",
      operation === "SELECT"
        ? "Columns (none selected = all):"
        : operation === "INSERT"
          ? "Values to insert (leave empty to skip a column; type NULL for null):"
          : "New values (only filled-in columns are updated; type NULL for null):",
      "muted"
    ));
    const selectableColumns = joinedTable
      ? [table, joinedTable].flatMap((source) => source.columns.map((column) => ({ column, source })))
      : table.columns.map((column) => ({ column, source: table }));
    selectableColumns.forEach(({ column, source }) => {
      const label = el("label", null, "builder-col");
      if (operation === "SELECT") {
        const checkbox = el("input");
        checkbox.type = "checkbox";
        checkbox.value = column.name;
        checkbox.dataset.table = source.name;
        label.appendChild(checkbox);
        label.appendChild(document.createTextNode(" " + (joinedTable ? source.name + "." : "") + column.name));
      } else {
        label.appendChild(document.createTextNode(column.name + " "));
        const input = el("input");
        input.dataset.column = column.name;
        input.placeholder = column.type || "";
        label.appendChild(input);
      }
      columnsBox.appendChild(label);
    });
  }

  function literal(value) {
    const trimmed = value.trim();
    if (/^null$/i.test(trimmed)) return "NULL";
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) return trimmed;
    return "'" + trimmed.replace(/'/g, "''") + "'";
  }

  function generateSql() {
    const operation = opSelect.value;
    const table = currentTable();
    if (!table) return;
    const where = document.getElementById("b-where").value.trim();
    const order = document.getElementById("b-order").value.trim();
    const limit = document.getElementById("b-limit").value.trim();
    const tableName = SelectBuilder.quoteIdent(table.name);
    let sql = "";
    if (operation === "SELECT") {
      const columns = [...columnsBox.querySelectorAll("input:checked")].map((checkbox) => ({
        table: checkbox.dataset.table,
        column: checkbox.value,
      }));
      const join = joinTableSelect.value ? {
        table: joinTableSelect.value,
        type: document.getElementById("b-join-type").value,
        leftColumn: joinLeftSelect.value,
        rightColumn: joinRightSelect.value,
      } : null;
      try {
        sqlBox.value = SelectBuilder.buildSelect({ table: table.name, columns, join, where, order, limit });
      } catch (error) {
        return showStatus(error.message, "error");
      }
      statusBox.hidden = true;
      sqlBox.focus();
      return;
    } else {
      const filled = [...columnsBox.querySelectorAll("input[data-column]")]
        .filter((input) => input.value.trim() !== "");
      if (operation === "INSERT") {
        if (!filled.length) return showStatus("Fill in at least one value to insert.", "error");
        sql = "INSERT INTO " + tableName + " (" +
          filled.map((input) => SelectBuilder.quoteIdent(input.dataset.column)).join(", ") +
          ")\nVALUES (" + filled.map((input) => literal(input.value)).join(", ") + ")";
      } else if (operation === "UPDATE") {
        if (!filled.length) return showStatus("Fill in at least one column to update.", "error");
        sql = "UPDATE " + tableName + "\nSET " +
          filled.map((input) => SelectBuilder.quoteIdent(input.dataset.column) + " = " + literal(input.value)).join(", ");
        if (where) sql += "\nWHERE " + where;
      } else if (operation === "DELETE") {
        sql = "DELETE FROM " + tableName;
        if (where) sql += "\nWHERE " + where;
      }
      if (!where && operation !== "INSERT") {
        showStatus("Warning: no WHERE clause – this will affect every row in " + table.name + ".", "warning");
      } else {
        statusBox.hidden = true;
      }
    }
    sqlBox.value = sql + ";";
    sqlBox.focus();
  }

  function runSql() {
    if (!db) return showStatus("SQLite is not ready yet.", "error");
    let operation;
    try {
      operation = QueryPolicy.validate(sqlBox.value, roleSelect.value);
    } catch (error) {
      resultsBox.replaceChildren();
      return showStatus(error.message, "error");
    }
    let statement;
    try {
      statement = db.prepare(sqlBox.value);
      const columns = statement.getColumnNames();
      const rows = [];
      let truncated = false;
      while (statement.step()) {
        if (rows.length < MAX_ROWS) rows.push(statement.get().map(valueForDisplay));
        else truncated = true;
      }
      const changes = db.getRowsModified();
      if (columns.length) {
        renderResults(columns, rows);
        showStatus(
          rows.length + " row(s) returned" + (truncated ? ` (limited to the first ${MAX_ROWS})` : ""),
          "success"
        );
      } else {
        resultsBox.replaceChildren();
        showStatus(changes + " row(s) affected", "success");
      }
      if (operation === "INSERT" || operation === "UPDATE" || operation === "DELETE") {
        const resultMessage = columns.length
          ? rows.length + " row(s) returned" + (truncated ? ` (limited to the first ${MAX_ROWS})` : "")
          : changes + " row(s) affected";
        try {
          saveDatabase();
          showStatus(resultMessage + "; changes saved on this browser.", "success");
        } catch (error) {
          showStatus(
            resultMessage + ", but could not save the changes in this browser: " + error.message,
            "error"
          );
        }
      }
      if (operation === "INSERT" || operation === "UPDATE" || operation === "DELETE") loadSchema();
    } catch (error) {
      resultsBox.replaceChildren();
      showStatus(error.message, "error");
    } finally {
      if (statement) statement.free();
    }
  }

  function setRole() {
    const isAdmin = roleSelect.value === "admin";
    workbench.dataset.isAdmin = String(isAdmin);
    roleBadge.textContent = isAdmin ? "ADMIN" : "USER";
    roleBadge.className = "badge badge-" + (isAdmin ? "admin" : "user");
    document.getElementById("admin-tools").hidden = !isAdmin;
    document.getElementById("role-hint").textContent = isAdmin
      ? "Admin demo role: SELECT, INSERT, UPDATE and DELETE are enabled."
      : "Regular users can build and run SELECT queries only.";
    const previous = opSelect.value;
    opSelect.replaceChildren(new Option("SELECT", "SELECT"));
    if (isAdmin) {
      ["INSERT", "UPDATE", "DELETE"].forEach((operation) =>
        opSelect.appendChild(new Option(operation, operation))
      );
    }
    if (isAdmin && previous !== "SELECT") opSelect.value = previous;
    else opSelect.value = "SELECT";
    renderBuilderColumns();
  }

  function renderMode() {
    const commerce = mode === "ecommerce";
    const gambling = mode === "gambling";
    const hospital = mode === "hospital";
    const gym = mode === "gym";
    const holidays = mode === "holidays";
    const dropship = mode === "dropship";
    const hotelWarehouse = mode === "hotelWarehouse";
    const funeral = mode === "funeral";
    const booking = mode === "booking";
    const restaurant = mode === "restaurant";
    const vending = mode === "vending";
    const settings = {
      bank: ["Bank SQL Workbench", "accounts", "balance", "banking"],
      ecommerce: ["E-commerce SQL Workbench", "orders", "price_cents", "e-commerce"],
      gambling: ["Online Gambling SQL Workbench", "bets", "stake_cents", "online gambling"],
      hospital: ["Hospital SQL Workbench", "patients", "patient_id", "hospital"],
      gym: ["Gym SQL Workbench", "members", "member_id", "gym"],
      holidays: ["Holidays SQL Workbench", "reservations", "reservation_id", "holidays"],
      dropship: ["Dropship Warehouse SQL Workbench", "inventory", "inventory_id", "dropship warehouse"],
      hotelWarehouse: ["Hotel SQL Workbench", "reservations", "reservation_id", "hotel"],
      funeral: ["Funeral Home SQL Workbench", "cases", "case_id", "funeral home"],
      booking: ["Online Booking SQL Workbench", "bookings", "booking_id", "online booking"],
      restaurant: ["Restaurant SQL Workbench", "orders", "order_id", "restaurant"],
      vending: ["Vending Machine Testing SQL Workbench", "inventory", "stock", "vending machine testing"],
    };
    const [title, sampleTable, sampleColumn, label] = settings[mode];
    document.getElementById("workbench-title").textContent = title;
    document.title = title;
    document.getElementById("commerce-principles").hidden = !commerce;
    document.getElementById("gambling-principles").hidden = !gambling;
    document.getElementById("hospital-principles").hidden = !hospital;
    document.getElementById("gym-principles").hidden = !gym;
    document.getElementById("holidays-principles").hidden = !holidays;
    document.getElementById("dropship-principles").hidden = !dropship;
    document.getElementById("hotel-warehouse-principles").hidden = !hotelWarehouse;
    document.getElementById("funeral-principles").hidden = !funeral;
    document.getElementById("booking-principles").hidden = !booking;
    document.getElementById("restaurant-principles").hidden = !restaurant;
    document.getElementById("vending-principles").hidden = !vending;
    sqlBox.placeholder = `SELECT * FROM ${sampleTable};`;
    document.getElementById("b-where").placeholder = `e.g. ${sampleColumn} > ${hospital || gym || holidays || dropship || hotelWarehouse || funeral || booking || restaurant || vending ? 1 : 1000}`;
    document.getElementById("b-order").placeholder = `e.g. ${sampleColumn} DESC`;
    const examplesBox = document.getElementById("examples");
    examplesBox.replaceChildren();
    datasets[mode].examples.forEach(([label, sql]) => {
      const item = el("li");
      const button = el("button", label, "link");
      button.type = "button";
      button.addEventListener("click", () => {
        sqlBox.value = sql;
        sqlBox.focus();
      });
      item.appendChild(button);
      examplesBox.appendChild(item);
    });
    joinGuide.replaceChildren(...Array.from(bankJoinGuide.childNodes, (node) => node.cloneNode(true)));
    if (mode !== "bank") {
      joinGuide.replaceChildren();
      const heading = el("h2", "Join knowledge");
      heading.id = "join-guide-title";
      joinGuide.appendChild(heading);
      const guidance = commerce
        ? "aggregate order lines and payments separately before reconciling totals"
        : gambling
          ? "aggregate wallet entries before reconciling settlements"
          : hospital
            ? "aggregate diagnoses and medication orders separately when counting encounters"
            : gym
              ? "aggregate bookings and payments separately when reporting memberships"
              : holidays
                ? "aggregate reserved rooms and payments separately when reporting reservations"
                : dropship
                  ? "aggregate shipments by order line before calculating order totals"
                  : hotelWarehouse
                    ? "aggregate receipts by purchase line and guests by reservation separately"
                    : funeral
                      ? "aggregate service selections and payments separately by case"
                      : booking
                        ? "aggregate bookings separately from payment attempts when counting slots"
                        : restaurant
                          ? "aggregate food lines and payments separately when reporting orders"
                          : "aggregate request attempts and stock movements separately when reporting transactions";
      joinGuide.appendChild(el("p", `Try these joins with the ${label} dataset. One-to-many joins can multiply rows: ${guidance}.`));
      datasets[mode].joins.forEach(([label, description, sql]) => {
        const details = el("details");
        details.appendChild(el("summary", label));
        details.appendChild(el("p", description));
        details.appendChild(el("pre")).appendChild(el("code", sql));
        joinGuide.appendChild(details);
      });
      joinGuide.appendChild(el("p", "Outer joins show NULL on the unmatched side. Put optional-side filters in ON when unmatched rows should remain.", "muted"));
    }
  }

  modeSelect.addEventListener("change", () => {
    const nextMode = modeSelect.value;
    let nextDb;
    try {
      saveDatabase();
      nextDb = loadDatabase(nextMode);
    } catch (error) {
      if (nextDb) nextDb.close();
      modeSelect.value = mode;
      return showStatus("Could not switch workbenches: " + error.message, "error");
    }
    db.close();
    db = nextDb;
    mode = nextMode;
    tableSelect.replaceChildren();
    joinTableSelect.replaceChildren(new Option("None", ""));
    for (const id of ["b-where", "b-order", "b-limit"]) document.getElementById(id).value = "";
    sqlBox.value = "";
    resultsBox.replaceChildren();
    loadSchema();
    renderMode();
    showStatus("Ready. " + document.title + " has its own saved database.", "success");
  });

  runButton.addEventListener("click", runSql);
  document.getElementById("clear").addEventListener("click", () => {
    sqlBox.value = "";
    resultsBox.replaceChildren();
    statusBox.hidden = true;
  });
  sqlBox.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      runSql();
    }
  });
  roleSelect.addEventListener("change", setRole);
  opSelect.addEventListener("change", renderBuilderColumns);
  tableSelect.addEventListener("change", () => {
    updateJoinTables();
    renderBuilderColumns();
  });
  joinTableSelect.addEventListener("change", () => {
    updateJoinColumns();
    renderBuilderColumns();
  });
  document.getElementById("b-generate").addEventListener("click", generateSql);
  resetButton.addEventListener("click", () => {
    if (!db || roleSelect.value !== "admin") return;
    if (!confirm("Restore " + document.title + " to the original mock data? Changes in this mode will be lost.")) return;
    let nextDb;
    try {
      nextDb = makeDatabase();
    } catch (error) {
      return showStatus("Could not reset database: " + error.message, "error");
    }
    db.close();
    db = nextDb;
    loadSchema();
    resultsBox.replaceChildren();
    try {
      DatabaseStorage.clear(window.localStorage, storageKeys[mode]);
      showStatus("Database restored to the original mock data.", "success");
    } catch (error) {
      showStatus(
        "Database reset for this page, but could not clear the saved data: " + error.message,
        "error"
      );
    }
  });

  setRole();
  renderMode();
  initSqlJs({
    locateFile: (file) => "./vendor/sql.js/" + file,
  }).then((SQL) => {
    window.SQL = SQL;
    db = loadDatabase(mode);
    loadSchema();
    runButton.disabled = false;
    modeSelect.disabled = false;
    resetButton.disabled = false;
    showStatus("Ready. SQLite is running in your browser; edits are saved on this device.", "success");
  }).catch((error) => {
    showStatus("Could not load browser SQLite or restore saved data: " + error.message, "error");
  });
})();
