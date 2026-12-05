# SQL-interpreter
Create SQL commands

## Bank SQL Workbench (web app)

A small Flask web application for writing and running SQL commands against a
mock **banking** relational database (SQLite, in memory).

The database contains five related tables: `branches`, `customers`,
`accounts`, `transactions` and `loans`, pre-filled with sample data.

### Features

- SQL editor with result table (Ctrl+Enter to run) and ready-made example queries
- Query builder that generates `SELECT` (and, for admins, `INSERT` / `UPDATE` / `DELETE`) commands
- Schema browser listing tables and columns
- Two user roles:

  | Role    | Read (`SELECT`) | Add (`INSERT`) | Edit (`UPDATE`) | Delete (`DELETE`) | Reset database |
  |---------|:---:|:---:|:---:|:---:|:---:|
  | `user`  | ✅ | ❌ | ❌ | ❌ | ❌ |
  | `admin` | ✅ | ✅ | ✅ | ✅ | ✅ |

  Permissions are enforced inside SQLite with an authorizer callback, so a
  regular user cannot modify data no matter which SQL they type. Schema
  changes (`CREATE`/`DROP`/`ALTER`), `PRAGMA`, `ATTACH` and transaction
  control are disabled for everyone to keep the mock database intact.
  Only one statement can be run at a time, results are limited to 500 rows
  and queries are stopped after 2 seconds.

### Running

```bash
pip install -r requirements.txt
python app.py
```

Open <http://127.0.0.1:5000> and sign in with one of the demo accounts:

| Username | Password   | Role  |
|----------|------------|-------|
| `user`   | `user123`  | regular user (read-only) |
| `admin`  | `admin123` | admin (add, edit, delete) |

Configuration via environment variables:

- `BANKAPP_SECRET_KEY` – Flask session secret (random per start if unset)
- `BANKAPP_ADMIN_USERNAME`, `BANKAPP_ADMIN_PASSWORD` – admin credentials
- `BANKAPP_USER_USERNAME`, `BANKAPP_USER_PASSWORD` – regular user credentials
- `BANKAPP_HOST`, `BANKAPP_PORT` – bind address (default `127.0.0.1:5000`)

The data lives in memory: it is shared by all signed-in users and restored to
the original sample data when the server restarts or an admin clicks
**Reset database**.

### Tests

```bash
python -m pytest
```
