from logging.config import fileConfig

from alembic import context
from sqlalchemy import text

import app.models  # noqa: F401
from app.core.config import get_settings
from app.db.base import Base
from app.db.session import configure_database, get_engine

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    settings = get_settings()
    url = config.get_main_option("sqlalchemy.url") or settings.sqlite_fallback_url
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    settings = get_settings()
    override_url = config.get_main_option("sqlalchemy.url")
    if override_url:
        settings = settings.model_copy(update={"database_url": override_url})
    configure_database(settings)
    connectable = get_engine()

    with connectable.connect() as connection:
        is_sqlite = connectable.dialect.name == "sqlite"
        if not is_sqlite:
            connection.execute(
                text(
                    "CREATE TABLE IF NOT EXISTS alembic_version "
                    "(version_num VARCHAR(64) NOT NULL, "
                    "CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num))"
                )
            )
            connection.execute(
                text("ALTER TABLE alembic_version ALTER COLUMN version_num TYPE VARCHAR(64)")
            )
            connection.commit()
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            render_as_batch=is_sqlite,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
