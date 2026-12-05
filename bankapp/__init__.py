"""Flask web application for writing SQL commands against a mock banking database."""

import hmac
import os
import secrets
from functools import wraps

from flask import (
    Flask,
    abort,
    flash,
    jsonify,
    redirect,
    render_template,
    request,
    session,
    url_for,
)
from werkzeug.security import check_password_hash, generate_password_hash

from .database import (
    EXAMPLE_QUERIES,
    ROLE_ADMIN,
    ROLE_USER,
    BankDatabase,
    PermissionDenied,
    QueryError,
)

DEFAULT_USERS = {
    "admin": {"password": "admin123", "role": ROLE_ADMIN},
    "user": {"password": "user123", "role": ROLE_USER},
}


def _build_users(config_users):
    return {
        name: {
            "password_hash": generate_password_hash(info["password"]),
            "role": info["role"],
        }
        for name, info in config_users.items()
    }


def _load_users_from_env():
    users = {}
    for name, info in DEFAULT_USERS.items():
        prefix = f"BANKAPP_{name.upper()}"
        username = os.environ.get(f"{prefix}_USERNAME", name)
        password = os.environ.get(f"{prefix}_PASSWORD", info["password"])
        users[username] = {"password": password, "role": info["role"]}
    return users


def create_app(config=None):
    app = Flask(__name__)
    app.config.update(
        SECRET_KEY=os.environ.get("BANKAPP_SECRET_KEY") or secrets.token_hex(32),
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        USERS=_load_users_from_env(),
    )
    if config:
        app.config.update(config)

    users = _build_users(app.config["USERS"])
    db = BankDatabase()
    app.extensions["bank_db"] = db

    def current_user():
        username = session.get("username")
        if username in users:
            return {"username": username, "role": users[username]["role"]}
        return None

    def csrf_token():
        token = session.get("csrf_token")
        if not token:
            token = secrets.token_urlsafe(32)
            session["csrf_token"] = token
        return token

    def check_csrf():
        expected = session.get("csrf_token")
        provided = request.headers.get("X-CSRF-Token") or request.form.get(
            "csrf_token"
        )
        if not expected or not provided or not hmac.compare_digest(expected, provided):
            abort(400, description="Invalid or missing CSRF token.")

    app.jinja_env.globals["csrf_token"] = csrf_token

    def login_required(view):
        @wraps(view)
        def wrapper(*args, **kwargs):
            if current_user() is None:
                if request.path.startswith("/api/"):
                    return jsonify(error="Authentication required."), 401
                return redirect(url_for("login"))
            return view(*args, **kwargs)

        return wrapper

    def admin_required(view):
        @wraps(view)
        @login_required
        def wrapper(*args, **kwargs):
            if current_user()["role"] != ROLE_ADMIN:
                return jsonify(error="Admin privileges required."), 403
            return view(*args, **kwargs)

        return wrapper

    @app.route("/login", methods=["GET", "POST"])
    def login():
        if request.method == "POST":
            check_csrf()
            username = request.form.get("username", "")
            password = request.form.get("password", "")
            user = users.get(username)
            if user and check_password_hash(user["password_hash"], password):
                session.clear()
                session["username"] = username
                return redirect(url_for("index"))
            flash("Invalid username or password.")
        if current_user():
            return redirect(url_for("index"))
        return render_template("login.html")

    @app.post("/logout")
    def logout():
        check_csrf()
        session.clear()
        return redirect(url_for("login"))

    @app.get("/")
    @login_required
    def index():
        return render_template(
            "index.html",
            user=current_user(),
            is_admin=current_user()["role"] == ROLE_ADMIN,
            examples=EXAMPLE_QUERIES,
        )

    @app.get("/api/schema")
    @login_required
    def api_schema():
        return jsonify(tables=db.schema())

    @app.post("/api/query")
    @login_required
    def api_query():
        check_csrf()
        payload = request.get_json(silent=True) or {}
        sql = payload.get("sql")
        if not isinstance(sql, str):
            return jsonify(error="Request body must contain a 'sql' string."), 400
        try:
            result = db.execute(sql, current_user()["role"])
        except PermissionDenied as exc:
            return jsonify(error=str(exc)), 403
        except QueryError as exc:
            return jsonify(error=str(exc)), 400
        return jsonify(result)

    @app.post("/api/reset")
    @admin_required
    def api_reset():
        check_csrf()
        db.reset()
        return jsonify(message="Database restored to the original mock data.")

    @app.errorhandler(400)
    def bad_request(exc):
        if request.path.startswith("/api/"):
            return jsonify(error=exc.description), 400
        return exc

    return app
