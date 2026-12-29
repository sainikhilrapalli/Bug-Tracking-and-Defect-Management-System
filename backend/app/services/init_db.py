from urllib.parse import urlparse
import psycopg

from app.core.config import settings


def ensure_database_exists() -> None:
    url = settings.DATABASE_URL
    if not url.startswith("postgresql"):
        print("Non-PostgreSQL DATABASE_URL configured; skipping CREATE DATABASE.")
        return

    clean_url = url.replace("postgresql+psycopg://", "postgresql://")
    parsed = urlparse(clean_url)
    db_name = parsed.path.lstrip("/") or "bug_tracker_db"
    port = parsed.port or 5432

    with psycopg.connect(
        host=parsed.hostname or "localhost",
        port=port,
        user=parsed.username or "postgres",
        password=parsed.password or "",
        dbname="postgres",
        autocommit=True,
    ) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", (db_name,))
            if cur.fetchone() is None:
                cur.execute(f'CREATE DATABASE "{db_name}"')
                print(f"Created PostgreSQL database: {db_name}")
            else:
                print(f"PostgreSQL database already exists: {db_name}")


if __name__ == "__main__":
    ensure_database_exists()
