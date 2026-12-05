# SQL-interpreter for banking

## Bank SQL Workbench

A static, browser-only SQL learning demo for a mock banking database. It runs
SQLite in WebAssembly and is designed to deploy to GitHub Pages; no Python
server, database service, account, or external runtime CDN is needed.

## Features

- Five related, pre-filled tables: `branches`, `customers`, `accounts`,
  `transactions`, and `loans`
- SQL editor with result tables, Ctrl+Enter execution, sample queries, and a
  query builder for `SELECT`, `INSERT`, `UPDATE`, and `DELETE`
- The SELECT builder can join one additional table using INNER, LEFT,
  RIGHT OUTER, or FULL OUTER JOIN;
  choose the matching columns and optionally select columns from either table.
  Qualify ambiguous column names in WHERE and ORDER BY (for example,
  `customers.customer_id`)
  RIGHT OUTER JOIN keeps all rows from the joined table; FULL OUTER JOIN keeps
  all rows from both tables. Unmatched columns appear as `NULL`.
- Schema browser and admin demo reset button
- A join knowledge section beneath the SQL editor with banking examples for
  each available join type
- A role switch that gives the regular-user demo `SELECT` access and the
  admin demo `SELECT`, `INSERT`, `UPDATE`, and `DELETE` access

The database is created in the visitor's browser. Changes are saved in that
browser's local storage and remain across page reloads and browser restarts on
the same device. The admin reset button restores the sample data and removes
the saved copy.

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

The SQL policy, query builder, and browser persistence have Node.js tests:

```bash
npm ci
npm test
```

The `sql.js` WebAssembly runtime is vendored under its MIT license in
`site/vendor/sql.js/`.
