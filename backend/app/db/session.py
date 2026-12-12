import logging
import urllib.parse
from dataclasses import dataclass
from pathlib import Path
from typing import Generator, Optional

from sqlalchemy import Engine, create_engine, event, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings

logger = logging.getLogger("landtrace.db")


@dataclass
class DatabaseRuntimeState:
    """Describes the active database engine and PostGIS/fallback status."""

    backend: str
    url_redacted: str
    postgis_enabled: bool
    postgis_version: Optional[str]
    fallback_active: bool
    fallback_reason: Optional[str]


_engine: Optional[Engine] = None
_session_factory: Optional[sessionmaker[Session]] = None
_runtime_state: Optional[DatabaseRuntimeState] = None


def _redact_url(raw_url: str) -> str:
    try:
        parsed = make_url(raw_url)
        return parsed.render_as_string(hide_password=True)
    except Exception:
        return "invalid-url"


def _ensure_sqlite_parent_dir(sqlite_url: str) -> None:
    parsed = make_url(sqlite_url)
    db_path = parsed.database
    if db_path and db_path != ":memory:":
        Path(db_path).expanduser().resolve().parent.mkdir(parents=True, exist_ok=True)


def _create_sqlite_engine(sqlite_url: str) -> Engine:
    _ensure_sqlite_parent_dir(sqlite_url)
    engine = create_engine(
        sqlite_url,
        connect_args={"check_same_thread": False},
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragmas(dbapi_connection: object, _connection_record: object) -> None:
        cursor = dbapi_connection.cursor()  # type: ignore[attr-defined]
        cursor.execute("PRAGMA foreign_keys=ON;")
        cursor.execute("PRAGMA journal_mode=WAL;")
        cursor.close()

    return engine


def _probe_postgres(postgres_url: str, timeout_seconds: int) -> tuple[Engine, Optional[str]]:
    engine = create_engine(
        postgres_url,
        pool_pre_ping=True,
        connect_args={"connect_timeout": timeout_seconds},
        future=True,
    )
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            ext_row = conn.execute(
                text("SELECT extversion FROM pg_extension WHERE extname = 'postgis'")
            ).first()
            postgis_version = str(ext_row[0]) if ext_row else None
        return engine, postgis_version
    except Exception:
        engine.dispose()
        raise


def _normalize_postgres_url(raw_url: str) -> str:
    """Normalize postgresql/postgres URIs to psycopg (v3) and guard unencoded '@' in passwords."""
    url = raw_url
    if url.startswith("postgres://"):
        url = "postgresql+psycopg://" + url[len("postgres://") :]
    elif url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://") :]

    if "://" in url:
        scheme, rest = url.split("://", 1)
        path_idx = min([i for i in (rest.find("/"), rest.find("?")) if i != -1], default=len(rest))
        authority = rest[:path_idx]
        suffix = rest[path_idx:]
        if authority.count("@") > 1 and ":" in authority:
            creds, hostpart = authority.rsplit("@", 1)
            user, raw_pw = creds.split(":", 1)
            unquoted_pw = urllib.parse.unquote(raw_pw)
            encoded_pw = urllib.parse.quote(unquoted_pw, safe="")
            url = f"{scheme}://{user}:{encoded_pw}@{hostpart}{suffix}"
    return url


def configure_database(settings: Optional[Settings] = None) -> DatabaseRuntimeState:
    """Initialize the active engine: PostgreSQL+PostGIS primary or SQLite fallback."""
    global _engine, _session_factory, _runtime_state

    cfg = settings or get_settings()

    if _engine is not None:
        _engine.dispose()

    target_url = _normalize_postgres_url((cfg.database_url or "").strip())

    if target_url.startswith("sqlite"):
        _engine = _create_sqlite_engine(target_url)
        _session_factory = sessionmaker(bind=_engine, autoflush=False, autocommit=False)
        _runtime_state = DatabaseRuntimeState(
            backend="sqlite",
            url_redacted=_redact_url(target_url),
            postgis_enabled=False,
            postgis_version=None,
            fallback_active=False,
            fallback_reason=None,
        )
        logger.info("Configured direct SQLite database at %s", _runtime_state.url_redacted)
        return _runtime_state

    try:
        pg_engine, postgis_version = _probe_postgres(
            target_url, timeout_seconds=cfg.db_connect_timeout_seconds
        )
        _engine = pg_engine
        _session_factory = sessionmaker(bind=_engine, autoflush=False, autocommit=False)
        _runtime_state = DatabaseRuntimeState(
            backend="postgresql",
            url_redacted=_redact_url(target_url),
            postgis_enabled=postgis_version is not None,
            postgis_version=postgis_version,
            fallback_active=False,
            fallback_reason=None,
        )
        logger.info(
            "Connected to PostgreSQL (%s), PostGIS=%s",
            _runtime_state.url_redacted,
            postgis_version or "disabled",
        )
        return _runtime_state
    except (SQLAlchemyError, OSError, Exception) as exc:
        if not cfg.allow_sqlite_fallback:
            logger.error("PostgreSQL connection failed and SQLite fallback is disabled: %s", exc)
            raise

        reason = f"PostgreSQL unavailable ({type(exc).__name__}); using SQLite fallback."
        logger.warning("%s Target=%s", reason, _redact_url(target_url))
        _engine = _create_sqlite_engine(cfg.sqlite_fallback_url)
        _session_factory = sessionmaker(bind=_engine, autoflush=False, autocommit=False)
        _runtime_state = DatabaseRuntimeState(
            backend="sqlite",
            url_redacted=_redact_url(cfg.sqlite_fallback_url),
            postgis_enabled=False,
            postgis_version=None,
            fallback_active=True,
            fallback_reason=reason,
        )
        return _runtime_state


def get_engine() -> Engine:
    if _engine is None:
        configure_database()
    assert _engine is not None
    return _engine


def get_session_factory() -> sessionmaker[Session]:
    if _session_factory is None:
        configure_database()
    assert _session_factory is not None
    return _session_factory


def get_db_status() -> DatabaseRuntimeState:
    if _runtime_state is None:
        return configure_database()
    return _runtime_state


def reset_db_state() -> None:
    """Dispose current engine and reset cached database state (used in tests)."""
    global _engine, _session_factory, _runtime_state
    if _engine is not None:
        _engine.dispose()
    _engine = None
    _session_factory = None
    _runtime_state = None


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped SQLAlchemy Session."""
    session_factory = get_session_factory()
    db = session_factory()
    try:
        yield db
    finally:
        db.close()
