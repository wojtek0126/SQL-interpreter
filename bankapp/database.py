"""Mock banking database and role-aware SQL execution."""

import math
import sqlite3
import threading
import time

ROLE_USER = "user"
ROLE_ADMIN = "admin"

MAX_ROWS = 500
QUERY_TIMEOUT_SECONDS = 2.0

SCHEMA = """
CREATE TABLE branches (
    branch_id   INTEGER PRIMARY KEY,
    name        TEXT NOT NULL,
    city        TEXT NOT NULL,
    opened_on   TEXT NOT NULL
);

CREATE TABLE customers (
    customer_id INTEGER PRIMARY KEY,
    first_name  TEXT NOT NULL,
    last_name   TEXT NOT NULL,
    email       TEXT NOT NULL UNIQUE,
    birth_date  TEXT NOT NULL,
    branch_id   INTEGER NOT NULL REFERENCES branches(branch_id)
);

CREATE TABLE accounts (
    account_id   INTEGER PRIMARY KEY,
    customer_id  INTEGER NOT NULL REFERENCES customers(customer_id),
    account_type TEXT NOT NULL CHECK (account_type IN ('checking', 'savings', 'business')),
    currency     TEXT NOT NULL DEFAULT 'USD',
    balance      NUMERIC NOT NULL DEFAULT 0,
    opened_on    TEXT NOT NULL
);

CREATE TABLE transactions (
    transaction_id INTEGER PRIMARY KEY,
    account_id     INTEGER NOT NULL REFERENCES accounts(account_id),
    tx_type        TEXT NOT NULL CHECK (tx_type IN ('deposit', 'withdrawal', 'transfer_in', 'transfer_out', 'fee')),
    amount         NUMERIC NOT NULL CHECK (amount > 0),
    tx_date        TEXT NOT NULL,
    description    TEXT
);

CREATE TABLE loans (
    loan_id       INTEGER PRIMARY KEY,
    customer_id   INTEGER NOT NULL REFERENCES customers(customer_id),
    principal     NUMERIC NOT NULL CHECK (principal > 0),
    interest_rate NUMERIC NOT NULL,
    start_date    TEXT NOT NULL,
    term_months   INTEGER NOT NULL,
    status        TEXT NOT NULL CHECK (status IN ('active', 'paid', 'defaulted'))
);
"""

SEED_DATA = {
    "branches": [
        (1, "Downtown", "New York", "2001-03-15"),
        (2, "Riverside", "Chicago", "2008-07-01"),
        (3, "Harbor", "San Francisco", "2015-11-20"),
    ],
    "customers": [
        (1, "Alice", "Johnson", "alice.johnson@example.com", "1985-04-12", 1),
        (2, "Bob", "Smith", "bob.smith@example.com", "1979-09-30", 1),
        (3, "Carla", "Diaz", "carla.diaz@example.com", "1992-01-05", 2),
        (4, "David", "Kim", "david.kim@example.com", "1988-12-19", 2),
        (5, "Eva", "Novak", "eva.novak@example.com", "1995-06-23", 3),
        (6, "Frank", "Miller", "frank.miller@example.com", "1970-02-14", 3),
        (7, "Grace", "Lee", "grace.lee@example.com", "2000-08-08", 1),
        (8, "Henry", "Brown", "henry.brown@example.com", "1983-11-02", 2),
    ],
    "accounts": [
        (101, 1, "checking", "USD", 2500.00, "2015-05-01"),
        (102, 1, "savings", "USD", 15000.00, "2016-01-10"),
        (103, 2, "checking", "USD", 820.50, "2012-03-22"),
        (104, 3, "checking", "USD", 4300.75, "2019-07-14"),
        (105, 3, "savings", "EUR", 9100.00, "2020-02-02"),
        (106, 4, "business", "USD", 52000.00, "2018-10-30"),
        (107, 5, "checking", "USD", 150.25, "2021-04-18"),
        (108, 6, "savings", "USD", 78000.00, "2010-06-06"),
        (109, 6, "checking", "USD", 3200.00, "2010-06-06"),
        (110, 7, "checking", "USD", 640.00, "2022-09-01"),
        (111, 8, "business", "USD", 23500.00, "2017-12-12"),
        (112, 8, "savings", "USD", 5000.00, "2019-03-03"),
    ],
    "transactions": [
        (1, 101, "deposit", 1200.00, "2024-01-03", "Salary"),
        (2, 101, "withdrawal", 200.00, "2024-01-05", "ATM withdrawal"),
        (3, 102, "deposit", 500.00, "2024-01-06", "Monthly savings"),
        (4, 103, "fee", 5.00, "2024-01-07", "Account maintenance fee"),
        (5, 104, "deposit", 3100.00, "2024-01-08", "Salary"),
        (6, 104, "transfer_out", 1000.00, "2024-01-09", "Transfer to savings"),
        (7, 105, "transfer_in", 1000.00, "2024-01-09", "Transfer from checking"),
        (8, 106, "deposit", 12500.00, "2024-01-10", "Client payment"),
        (9, 106, "withdrawal", 4300.00, "2024-01-12", "Supplier invoice"),
        (10, 107, "deposit", 300.00, "2024-01-12", "Cash deposit"),
        (11, 107, "withdrawal", 150.00, "2024-01-14", "Groceries"),
        (12, 108, "deposit", 2000.00, "2024-01-15", "Dividend"),
        (13, 109, "withdrawal", 750.00, "2024-01-16", "Rent"),
        (14, 110, "deposit", 900.00, "2024-01-17", "Salary"),
        (15, 110, "withdrawal", 260.00, "2024-01-18", "Utilities"),
        (16, 111, "deposit", 8000.00, "2024-01-19", "Client payment"),
        (17, 111, "fee", 25.00, "2024-01-20", "Wire transfer fee"),
        (18, 112, "deposit", 1000.00, "2024-01-21", "Monthly savings"),
        (19, 101, "withdrawal", 89.99, "2024-01-22", "Online purchase"),
        (20, 103, "deposit", 450.00, "2024-01-23", "Refund"),
    ],
    "loans": [
        (1, 1, 250000.00, 4.25, "2018-06-01", 360, "active"),
        (2, 3, 18000.00, 6.10, "2021-03-15", 60, "active"),
        (3, 4, 75000.00, 5.50, "2019-01-10", 120, "active"),
        (4, 6, 12000.00, 7.00, "2012-05-05", 48, "paid"),
        (5, 8, 30000.00, 8.25, "2020-08-20", 72, "defaulted"),
    ],
}

EXAMPLE_QUERIES = [
    {
        "title": "All customers",
        "sql": "SELECT * FROM customers;",
    },
    {
        "title": "Total balance per customer",
        "sql": (
            "SELECT c.first_name, c.last_name, SUM(a.balance) AS total_balance\n"
            "FROM customers c\n"
            "JOIN accounts a ON a.customer_id = c.customer_id\n"
            "GROUP BY c.customer_id\n"
            "ORDER BY total_balance DESC;"
        ),
    },
    {
        "title": "Accounts per branch",
        "sql": (
            "SELECT b.name AS branch, COUNT(a.account_id) AS accounts\n"
            "FROM branches b\n"
            "JOIN customers c ON c.branch_id = b.branch_id\n"
            "JOIN accounts a ON a.customer_id = c.customer_id\n"
            "GROUP BY b.branch_id;"
        ),
    },
    {
        "title": "Recent withdrawals",
        "sql": (
            "SELECT * FROM transactions\n"
            "WHERE tx_type = 'withdrawal'\n"
            "ORDER BY tx_date DESC;"
        ),
    },
    {
        "title": "Active loans",
        "sql": "SELECT * FROM loans WHERE status = 'active';",
    },
]

_READ_ACTIONS = {
    sqlite3.SQLITE_SELECT,
    sqlite3.SQLITE_READ,
    sqlite3.SQLITE_FUNCTION,
    sqlite3.SQLITE_RECURSIVE,
}
_WRITE_ACTIONS = {
    sqlite3.SQLITE_INSERT,
    sqlite3.SQLITE_UPDATE,
    sqlite3.SQLITE_DELETE,
}
ALLOWED_ACTIONS = {
    ROLE_USER: frozenset(_READ_ACTIONS),
    ROLE_ADMIN: frozenset(_READ_ACTIONS | _WRITE_ACTIONS),
}


def _json_safe(value):
    """Convert SQLite values that JSON cannot represent into strings."""
    if isinstance(value, bytes):
        return "x'" + value.hex().upper() + "'"
    if isinstance(value, float) and not math.isfinite(value):
        return str(value)
    return value


class QueryError(Exception):
    """Raised when a SQL command fails."""


class PermissionDenied(QueryError):
    """Raised when the current role is not allowed to run a SQL command."""


class BankDatabase:
    """Thread-safe in-memory SQLite database seeded with mock banking data."""

    def __init__(self):
        self._lock = threading.Lock()
        self._conn = None
        self.reset()

    def reset(self):
        """(Re)create the database with the original mock data."""
        with self._lock:
            if self._conn is not None:
                self._conn.close()
            # Autocommit mode: every user statement is applied atomically on
            # its own, without implicit BEGIN statements (which the
            # authorizer would otherwise have to permit).
            conn = sqlite3.connect(
                ":memory:", check_same_thread=False, isolation_level=None
            )
            conn.execute("PRAGMA foreign_keys = ON")
            conn.executescript(SCHEMA)
            with conn:
                conn.execute("BEGIN")
                for table, rows in SEED_DATA.items():
                    placeholders = ", ".join("?" * len(rows[0]))
                    conn.executemany(
                        f"INSERT INTO {table} VALUES ({placeholders})", rows
                    )
            self._conn = conn

    def schema(self):
        """Return the list of tables with their columns."""
        with self._lock:
            tables = [
                row[0]
                for row in self._conn.execute(
                    "SELECT name FROM sqlite_master WHERE type = 'table' "
                    "AND name NOT LIKE 'sqlite_%' ORDER BY rowid"
                )
            ]
            result = []
            for table in tables:
                columns = [
                    {
                        "name": col[1],
                        "type": col[2],
                        "primary_key": bool(col[5]),
                        "not_null": bool(col[3]),
                    }
                    for col in self._conn.execute(f'PRAGMA table_info("{table}")')
                ]
                result.append({"name": table, "columns": columns})
            return result

    def execute(self, sql, role):
        """Execute a single SQL statement with the permissions of ``role``."""
        if role not in ALLOWED_ACTIONS:
            raise PermissionDenied(f"Unknown role: {role!r}")
        sql = (sql or "").strip()
        if not sql:
            raise QueryError("Please enter a SQL command.")

        allowed = ALLOWED_ACTIONS[role]
        denied = []

        def authorizer(action, *_args):
            if action in allowed:
                return sqlite3.SQLITE_OK
            denied.append(action)
            return sqlite3.SQLITE_DENY

        deadline = time.monotonic() + QUERY_TIMEOUT_SECONDS

        def progress():
            return 1 if time.monotonic() > deadline else 0

        with self._lock:
            conn = self._conn
            conn.set_authorizer(authorizer)
            conn.set_progress_handler(progress, 10000)
            try:
                cursor = conn.execute(sql)
                columns = (
                    [d[0] for d in cursor.description] if cursor.description else []
                )
                rows = cursor.fetchmany(MAX_ROWS + 1) if columns else []
                rowcount = cursor.rowcount
                cursor.close()
            except sqlite3.Error as exc:
                if denied:
                    raise PermissionDenied(self._denied_message(role)) from exc
                if isinstance(exc, sqlite3.OperationalError) and str(exc) == "interrupted":
                    raise QueryError(
                        f"Query took longer than {QUERY_TIMEOUT_SECONDS:g} seconds and was stopped."
                    ) from exc
                raise QueryError(str(exc)) from exc
            except sqlite3.Warning as exc:
                raise QueryError(str(exc)) from exc
            finally:
                conn.set_authorizer(None)
                conn.set_progress_handler(None, 0)

        truncated = len(rows) > MAX_ROWS
        rows = [[_json_safe(v) for v in r] for r in rows[:MAX_ROWS]]
        if columns:
            message = f"{len(rows)} row(s) returned"
            if truncated:
                message += f" (limited to the first {MAX_ROWS})"
        else:
            message = f"{max(rowcount, 0)} row(s) affected"
        return {
            "columns": columns,
            "rows": rows,
            "rowcount": rowcount,
            "truncated": truncated,
            "message": message,
        }

    @staticmethod
    def _denied_message(role):
        if role == ROLE_USER:
            return (
                "Permission denied: regular users can only read data "
                "(SELECT queries). Adding, editing and deleting requires an admin."
            )
        return (
            "Permission denied: only SELECT, INSERT, UPDATE and DELETE "
            "commands are allowed. Schema changes, PRAGMA, ATTACH and "
            "transaction control are disabled."
        )
