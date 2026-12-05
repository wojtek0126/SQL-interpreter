(function () {
  "use strict";

  const csrfToken = document.querySelector('meta[name="csrf-token"]').content;
  const isAdmin = document.querySelector(".layout").dataset.isAdmin === "true";
  const sqlBox = document.getElementById("sql");
  const statusBox = document.getElementById("status");
  const resultsBox = document.getElementById("results");
  const opSelect = document.getElementById("b-op");
  const tableSelect = document.getElementById("b-table");
  const columnsBox = document.getElementById("b-columns");
  let tables = [];

  function api(url, body) {
    return fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    }).then((resp) => resp.json().then((data) => ({ ok: resp.ok, data })));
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

  function renderResults(data) {
    resultsBox.replaceChildren();
    if (!data.columns || data.columns.length === 0) return;
    const table = el("table");
    const headRow = el("tr");
    data.columns.forEach((c) => headRow.appendChild(el("th", c)));
    table.appendChild(el("thead")).appendChild(headRow);
    const tbody = table.appendChild(el("tbody"));
    data.rows.forEach((row) => {
      const tr = el("tr");
      row.forEach((v) => tr.appendChild(v === null ? el("td", "NULL", "null") : el("td", String(v))));
      tbody.appendChild(tr);
    });
    resultsBox.appendChild(table);
  }

  function loadSchema() {
    return api("/api/schema").then(({ ok, data }) => {
      const box = document.getElementById("schema");
      box.replaceChildren();
      if (!ok) {
        box.textContent = data.error || "Could not load schema.";
        return;
      }
      tables = data.tables;
      tables.forEach((t) => {
        const details = el("details");
        const summary = el("summary", t.name);
        details.appendChild(summary);
        const ul = el("ul");
        t.columns.forEach((c) => {
          const li = el("li");
          li.appendChild(el("span", c.name, c.primary_key ? "pk" : ""));
          li.appendChild(el("span", " " + (c.type || ""), "muted"));
          ul.appendChild(li);
        });
        details.appendChild(ul);
        box.appendChild(details);
      });
      const previous = tableSelect.value;
      tableSelect.replaceChildren();
      tables.forEach((t) => tableSelect.appendChild(new Option(t.name, t.name)));
      if (previous) tableSelect.value = previous;
      renderBuilderColumns();
    });
  }

  function currentTable() {
    return tables.find((t) => t.name === tableSelect.value);
  }

  function renderBuilderColumns() {
    const op = opSelect.value;
    const table = currentTable();
    columnsBox.replaceChildren();
    document.getElementById("b-where-wrap").hidden = op === "INSERT";
    document.getElementById("b-order-wrap").hidden = op !== "SELECT";
    document.getElementById("b-limit-wrap").hidden = op !== "SELECT";
    if (!table || op === "DELETE") return;
    if (op === "SELECT") {
      columnsBox.appendChild(el("p", "Columns (none selected = all):", "muted"));
    } else {
      columnsBox.appendChild(el("p", op === "INSERT"
        ? "Values to insert (leave empty to skip a column; type NULL for null):"
        : "New values (only filled-in columns are updated; type NULL for null):", "muted"));
    }
    table.columns.forEach((c) => {
      const label = el("label", null, "builder-col");
      if (op === "SELECT") {
        const cb = el("input");
        cb.type = "checkbox";
        cb.value = c.name;
        label.appendChild(cb);
        label.appendChild(document.createTextNode(" " + c.name));
      } else {
        label.appendChild(document.createTextNode(c.name + " "));
        const input = el("input");
        input.dataset.column = c.name;
        input.placeholder = c.type || "";
        label.appendChild(input);
      }
      columnsBox.appendChild(label);
    });
  }

  function quoteIdent(name) {
    return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? name : '"' + name.replace(/"/g, '""') + '"';
  }

  function literal(value) {
    const v = value.trim();
    if (/^null$/i.test(v)) return "NULL";
    if (/^-?\d+(\.\d+)?$/.test(v)) return v;
    return "'" + v.replace(/'/g, "''") + "'";
  }

  function generateSql() {
    const op = opSelect.value;
    const table = currentTable();
    if (!table) return;
    const where = document.getElementById("b-where").value.trim();
    const order = document.getElementById("b-order").value.trim();
    const limit = document.getElementById("b-limit").value.trim();
    const t = quoteIdent(table.name);
    let sql = "";
    if (op === "SELECT") {
      const cols = [...columnsBox.querySelectorAll("input:checked")].map((cb) => quoteIdent(cb.value));
      sql = "SELECT " + (cols.length ? cols.join(", ") : "*") + "\nFROM " + t;
      if (where) sql += "\nWHERE " + where;
      if (order) sql += "\nORDER BY " + order;
      if (limit) sql += "\nLIMIT " + parseInt(limit, 10);
    } else {
      const filled = [...columnsBox.querySelectorAll("input[data-column]")].filter((i) => i.value.trim() !== "");
      if (op === "INSERT") {
        if (!filled.length) return showStatus("Fill in at least one value to insert.", "error");
        sql = "INSERT INTO " + t + " (" + filled.map((i) => quoteIdent(i.dataset.column)).join(", ") +
          ")\nVALUES (" + filled.map((i) => literal(i.value)).join(", ") + ")";
      } else if (op === "UPDATE") {
        if (!filled.length) return showStatus("Fill in at least one column to update.", "error");
        sql = "UPDATE " + t + "\nSET " + filled.map((i) => quoteIdent(i.dataset.column) + " = " + literal(i.value)).join(", ");
        if (where) sql += "\nWHERE " + where;
      } else if (op === "DELETE") {
        sql = "DELETE FROM " + t;
        if (where) sql += "\nWHERE " + where;
      }
      if (!where && op !== "INSERT") {
        showStatus("Warning: no WHERE clause – this will affect every row in " + table.name + ".", "warning");
      } else {
        statusBox.hidden = true;
      }
    }
    sqlBox.value = sql + ";";
    sqlBox.focus();
  }

  function runSql() {
    const sql = sqlBox.value;
    if (!sql.trim()) return showStatus("Please enter a SQL command.", "error");
    api("/api/query", { sql }).then(({ ok, data }) => {
      if (!ok) {
        resultsBox.replaceChildren();
        return showStatus(data.error || "Query failed.", "error");
      }
      showStatus(data.message, "success");
      renderResults(data);
    }).catch(() => showStatus("Network error.", "error"));
  }

  document.getElementById("run").addEventListener("click", runSql);
  document.getElementById("clear").addEventListener("click", () => {
    sqlBox.value = "";
    resultsBox.replaceChildren();
    statusBox.hidden = true;
  });
  sqlBox.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      runSql();
    }
  });
  opSelect.addEventListener("change", renderBuilderColumns);
  tableSelect.addEventListener("change", renderBuilderColumns);
  document.getElementById("b-generate").addEventListener("click", generateSql);
  document.querySelectorAll(".examples [data-sql]").forEach((btn) =>
    btn.addEventListener("click", () => {
      sqlBox.value = btn.dataset.sql;
      sqlBox.focus();
    })
  );

  if (isAdmin) {
    document.getElementById("reset-db").addEventListener("click", () => {
      if (!confirm("Restore the database to the original mock data? All changes will be lost.")) return;
      api("/api/reset", {}).then(({ ok, data }) => {
        showStatus(ok ? data.message : data.error, ok ? "success" : "error");
        resultsBox.replaceChildren();
        loadSchema();
      });
    });
  }

  loadSchema();
})();
