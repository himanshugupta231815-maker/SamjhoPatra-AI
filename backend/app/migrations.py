from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


def migrate_database(engine: Engine) -> None:
    """Apply additive, data-preserving columns to existing SQLite/PostgreSQL databases."""
    columns = {column["name"] for column in inspect(engine).get_columns("documents")}
    additions = {
        "simple_mode": "BOOLEAN NOT NULL DEFAULT FALSE",
        "consented_at": "TIMESTAMP NULL",
        "consent_policy_version": "VARCHAR(40) NULL",
    }
    with engine.begin() as connection:
        for name, sql_type in additions.items():
            if name not in columns:
                connection.execute(text(f'ALTER TABLE documents ADD COLUMN "{name}" {sql_type}'))
