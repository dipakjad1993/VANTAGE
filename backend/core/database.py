from sqlalchemy import create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker
from config.settings import settings

_engine_kwargs = {
    "pool_pre_ping": True,
}
if "sqlite" in settings.DATABASE_URL:
    _engine_kwargs["connect_args"] = {"check_same_thread": False}
else:
    _engine_kwargs.update({
        "pool_size": settings.DB_POOL_SIZE,
        "max_overflow": settings.DB_MAX_OVERFLOW,
    })

engine = create_engine(settings.DATABASE_URL, **_engine_kwargs)

# ---- SQLite robustness: WAL mode + busy timeout + FK enforcement ----
# Prevents "database is locked" under concurrent analysis writes/polling.
if "sqlite" in settings.DATABASE_URL:
    @event.listens_for(engine, "connect")
    def _set_sqlite_pragmas(dbapi_connection, connection_record):  # pragma: no cover
        try:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA journal_mode=WAL;")
            cursor.execute("PRAGMA busy_timeout=30000;")
            cursor.execute("PRAGMA synchronous=NORMAL;")
            cursor.execute("PRAGMA foreign_keys=ON;")
            cursor.close()
        except Exception:
            pass

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def init_db():
    """Create tables + enforce WAL pragmas. Called from lifespan, init_db.py, start_server.py."""
    # Import models here to ensure all tables are registered before create_all.
    try:
        import backend.models.models  # noqa: F401
    except Exception:
        pass
    Base.metadata.create_all(bind=engine)
    _ensure_tenant_schema()
    # Enforce WAL on file DBs even if event listener missed (e.g. existing connection).
    if "sqlite" in settings.DATABASE_URL:
        try:
            with engine.connect() as conn:
                conn.exec_driver_sql("PRAGMA journal_mode=WAL;")
                conn.exec_driver_sql("PRAGMA busy_timeout=30000;")
        except Exception:
            pass
    return True


def _ensure_tenant_schema() -> None:
    """Best-effort additive migration for existing SQLite/Postgres databases."""
    try:
        with engine.begin() as conn:
            if "sqlite" in settings.DATABASE_URL:
                conn.exec_driver_sql(
                    "CREATE TABLE IF NOT EXISTS tenants ("
                    "id VARCHAR(128) PRIMARY KEY, name VARCHAR(255) NOT NULL, "
                    "created_at DATETIME)"
                )
                columns = {
                    row[1] for row in conn.exec_driver_sql("PRAGMA table_info(brands)").fetchall()
                }
                if "tenant_id" not in columns:
                    conn.exec_driver_sql(
                        "ALTER TABLE brands ADD COLUMN tenant_id VARCHAR(128) "
                        "NOT NULL DEFAULT 'local'"
                    )
                conn.exec_driver_sql(
                    "CREATE INDEX IF NOT EXISTS ix_brands_tenant_id ON brands (tenant_id)"
                )
                conn.exec_driver_sql(
                    "INSERT OR IGNORE INTO tenants (id, name, created_at) "
                    "VALUES ('local', 'Local workspace', CURRENT_TIMESTAMP)"
                )
            else:
                conn.exec_driver_sql(
                    "CREATE TABLE IF NOT EXISTS tenants ("
                    "id VARCHAR(128) PRIMARY KEY, name VARCHAR(255) NOT NULL, "
                    "created_at TIMESTAMP)"
                )
                conn.exec_driver_sql(
                    "ALTER TABLE brands ADD COLUMN IF NOT EXISTS tenant_id VARCHAR(128) "
                    "NOT NULL DEFAULT 'local'"
                )
                conn.exec_driver_sql(
                    "CREATE INDEX IF NOT EXISTS ix_brands_tenant_id ON brands (tenant_id)"
                )
                conn.exec_driver_sql(
                    "INSERT INTO tenants (id, name, created_at) "
                    "VALUES ('local', 'Local workspace', CURRENT_TIMESTAMP) "
                    "ON CONFLICT (id) DO NOTHING"
                )
    except Exception:
        # create_all handles fresh databases; existing deployments are repaired by
        # the Alembic migration before the next release.
        pass


_ensure_tenant_schema()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
