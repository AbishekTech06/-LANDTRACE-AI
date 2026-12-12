"""Phase 01 parcels table

Revision ID: 0001_phase01_parcels
Revises:
Create Date: 2026-12-08
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from app.db.types import GeoGeometry

revision: str = "0001_phase01_parcels"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "parcels",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("parcel_code", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("region", sa.String(length=120), nullable=False),
        sa.Column("area_hectares", sa.Float(), nullable=False),
        sa.Column("ndvi_score", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="monitored"),
        sa.Column("geometry", GeoGeometry(geometry_type="GEOMETRY", srid=4326), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_parcels_id", "parcels", ["id"], unique=False)
    op.create_index("ix_parcels_parcel_code", "parcels", ["parcel_code"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_parcels_parcel_code", table_name="parcels")
    op.drop_index("ix_parcels_id", table_name="parcels")
    op.drop_table("parcels")
