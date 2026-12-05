import re

import pytest

from bankapp import create_app
from bankapp.database import (
    ROLE_ADMIN,
    ROLE_USER,
    BankDatabase,
    PermissionDenied,
    QueryError,
)


@pytest.fixture
def app():
    return create_app({"TESTING": True, "SECRET_KEY": "test"})


@pytest.fixture
def client(app):
    return app.test_client()


def get_csrf(client, path="/login"):
    html = client.get(path).get_data(as_text=True)
    return re.search(r'name="csrf_token" value="([^"]+)"', html).group(1)


def login(client, username, password):
    token = get_csrf(client)
    return client.post(
        "/login",
        data={"username": username, "password": password, "csrf_token": token},
    )


def logged_in(client, username, password):
    login(client, username, password)
    html = client.get("/").get_data(as_text=True)
    return re.search(r'name="csrf-token" content="([^"]+)"', html).group(1)


def query(client, token, sql):
    return client.post("/api/query", json={"sql": sql}, headers={"X-CSRF-Token": token})


# --- database layer -------------------------------------------------------


def test_seed_data_present():
    db = BankDatabase()
    names = [t["name"] for t in db.schema()]
    assert names == ["branches", "customers", "accounts", "transactions", "loans"]
    result = db.execute("SELECT COUNT(*) FROM customers", ROLE_USER)
    assert result["rows"] == [[8]]


@pytest.mark.parametrize(
    "sql",
    [
        "INSERT INTO branches VALUES (9, 'X', 'Y', '2024-01-01')",
        "UPDATE accounts SET balance = 0",
        "DELETE FROM transactions",
        "DROP TABLE loans",
        "PRAGMA foreign_keys = OFF",
    ],
)
def test_regular_user_cannot_modify(sql):
    db = BankDatabase()
    with pytest.raises(PermissionDenied):
        db.execute(sql, ROLE_USER)
    assert db.execute("SELECT COUNT(*) FROM transactions", ROLE_USER)["rows"] == [[20]]


def test_admin_can_add_edit_delete():
    db = BankDatabase()
    db.execute("INSERT INTO branches VALUES (4, 'Uptown', 'Boston', '2024-01-01')", ROLE_ADMIN)
    db.execute("UPDATE branches SET city = 'Austin' WHERE branch_id = 4", ROLE_ADMIN)
    assert db.execute("SELECT city FROM branches WHERE branch_id = 4", ROLE_USER)["rows"] == [["Austin"]]
    result = db.execute("DELETE FROM branches WHERE branch_id = 4", ROLE_ADMIN)
    assert result["rowcount"] == 1
    assert db.execute("SELECT COUNT(*) FROM branches", ROLE_USER)["rows"] == [[3]]


@pytest.mark.parametrize(
    "sql",
    ["DROP TABLE loans", "CREATE TABLE x (a)", "ATTACH DATABASE 'x.db' AS x", "PRAGMA foreign_keys = OFF"],
)
def test_admin_cannot_change_schema_or_attach(sql):
    with pytest.raises(PermissionDenied):
        BankDatabase().execute(sql, ROLE_ADMIN)


def test_errors_and_reset():
    db = BankDatabase()
    with pytest.raises(QueryError):
        db.execute("SELEC nonsense", ROLE_USER)
    with pytest.raises(QueryError):
        db.execute("SELECT 1; SELECT 2", ROLE_USER)
    with pytest.raises(QueryError):  # foreign key enforced
        db.execute("INSERT INTO accounts VALUES (999, 999, 'checking', 'USD', 1, '2024-01-01')", ROLE_ADMIN)
    db.execute("DELETE FROM transactions", ROLE_ADMIN)
    db.reset()
    assert db.execute("SELECT COUNT(*) FROM transactions", ROLE_USER)["rows"] == [[20]]


# --- web layer -------------------------------------------------------------


def test_requires_login(client):
    assert client.get("/").status_code == 302
    assert client.get("/api/schema").status_code == 401


def test_invalid_login(client):
    resp = login(client, "admin", "wrong")
    assert b"Invalid username or password" in resp.data


def test_user_role_via_api(client):
    token = logged_in(client, "user", "user123")
    resp = query(client, token, "SELECT * FROM accounts")
    assert resp.status_code == 200
    assert len(resp.get_json()["rows"]) == 12
    resp = query(client, token, "DELETE FROM accounts")
    assert resp.status_code == 403
    assert client.post("/api/reset", headers={"X-CSRF-Token": token}).status_code == 403
    page = client.get("/").get_data(as_text=True)
    assert "Reset database" not in page
    assert '<option value="DELETE">' not in page


def test_admin_role_via_api(client):
    token = logged_in(client, "admin", "admin123")
    resp = query(client, token, "UPDATE accounts SET balance = 0 WHERE account_id = 101")
    assert resp.status_code == 200
    assert resp.get_json()["rowcount"] == 1
    assert client.post("/api/reset", headers={"X-CSRF-Token": token}).status_code == 200
    page = client.get("/").get_data(as_text=True)
    assert "Reset database" in page


def test_api_requires_csrf(client):
    logged_in(client, "admin", "admin123")
    resp = client.post("/api/query", json={"sql": "SELECT 1"})
    assert resp.status_code == 400


def test_non_json_values_are_converted(client):
    token = logged_in(client, "user", "user123")
    resp = query(client, token, "SELECT x'00FF', 1e999")
    assert resp.status_code == 200
    assert resp.get_json()["rows"] == [["x'00FF'", "inf"]]
