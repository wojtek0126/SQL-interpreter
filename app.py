"""Run the Bank SQL Workbench development server."""

import os

from bankapp import create_app

app = create_app()

if __name__ == "__main__":
    app.run(
        host=os.environ.get("BANKAPP_HOST", "127.0.0.1"),
        port=int(os.environ.get("BANKAPP_PORT", "5000")),
    )
