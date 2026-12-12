"""Phase 05 GIS spatial validation, historical snapshots, doc-to-map matches, and GIST indexes

Revision ID: 0005_phase05_gis_intelligence
Revises: 0004_phase04_document_intelligence
Create Date: 2026-12-08
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from app.db.types import GeoGeometry

revision: str = "0005_phase05_gis_intelligence"
down_revision: Union[str, None] = "0004_phase04_document_intelligence"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    dialect_name = op.get_bind().dialect.name

    with op.batch_alter_table("land_records") as batch_op:
        batch_op.add_column(sa.Column("subdivision_number", sa.String(length=32), nullable=True))
        batch_op.add_column(
            sa.Column(
                "official_boundary_source",
                sa.String(length=120),
                nullable=False,
                server_default="user_submitted",
            )
        )
        batch_op.create_index("ix_land_records_subdivision_number", ["subdivision_number"])

    if dialect_name == "postgresql":
        op.execute(
            "CREATE INDEX IF NOT EXISTS ix_land_records_geometry_gist ON land_records USING GIST (geometry)"
        )
        op.execute(
            "CREATE INDEX IF NOT EXISTS ix_parcels_geometry_gist ON parcels USING GIST (geometry)"
        )
    else:
        op.create_index(
            "ix_land_records_spatial_lookup",
            "land_records",
            ["state", "district", "survey_number"],
        )

    op.create_table(
        "land_record_history",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "land_record_id",
            sa.Integer(),
            sa.ForeignKey("land_records.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("effective_date", sa.DateTime(timezone=True), nullable=False),
        sa.Column("owner_name", sa.String(length=240), nullable=False),
        sa.Column("survey_number", sa.String(length=64), nullable=False),
        sa.Column("subdivision_number", sa.String(length=32), nullable=True),
        sa.Column("extent_acres", sa.Float(), nullable=False),
        sa.Column("extent_hectares", sa.Float(), nullable=False),
        sa.Column("land_type", sa.String(length=40), nullable=False),
        sa.Column("geometry", GeoGeometry(geometry_type="GEOMETRY", srid=4326), nullable=False),
        sa.Column("document_reference", sa.String(length=120), nullable=True),
        sa.Column(
            "source_document_id",
            sa.Integer(),
            sa.ForeignKey("land_documents.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("change_summary", sa.String(length=300), nullable=False),
        sa.Column("is_synthetic_demo", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_land_record_history_id", "land_record_history", ["id"])
    op.create_index(
        "ix_land_record_history_land_record_id", "land_record_history", ["land_record_id"]
    )
    op.create_index(
        "ix_land_record_history_effective_date", "land_record_history", ["effective_date"]
    )

    op.create_table(
        "document_parcel_matches",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "document_id",
            sa.Integer(),
            sa.ForeignKey("land_documents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "land_record_id",
            sa.Integer(),
            sa.ForeignKey("land_records.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("match_confidence", sa.Float(), nullable=False),
        sa.Column("match_status", sa.String(length=32), nullable=False),
        sa.Column("is_ambiguous", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("matched_fields", sa.JSON(), nullable=False),
        sa.Column("conflicting_fields", sa.JSON(), nullable=False),
        sa.Column("missing_fields", sa.JSON(), nullable=False),
        sa.Column(
            "reviewed_by_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_document_parcel_matches_id", "document_parcel_matches", ["id"])
    op.create_index(
        "ix_document_parcel_matches_document_id", "document_parcel_matches", ["document_id"]
    )
    op.create_index(
        "ix_document_parcel_matches_land_record_id",
        "document_parcel_matches",
        ["land_record_id"],
    )
    op.create_index(
        "ix_document_parcel_matches_match_status", "document_parcel_matches", ["match_status"]
    )

    op.create_table(
        "spatial_validation_issues",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "land_record_id",
            sa.Integer(),
            sa.ForeignKey("land_records.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "related_parcel_id",
            sa.Integer(),
            sa.ForeignKey("land_records.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("issue_type", sa.String(length=64), nullable=False),
        sa.Column("severity", sa.String(length=24), nullable=False),
        sa.Column("spatial_operation", sa.String(length=64), nullable=False),
        sa.Column("calculation_details", sa.JSON(), nullable=False),
        sa.Column("evidence", sa.Text(), nullable=False),
        sa.Column("recommended_action", sa.String(length=280), nullable=False),
        sa.Column("review_status", sa.String(length=32), nullable=False, server_default="open"),
        sa.Column("reviewer_comments", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_spatial_validation_issues_id", "spatial_validation_issues", ["id"])
    op.create_index(
        "ix_spatial_validation_issues_land_record_id",
        "spatial_validation_issues",
        ["land_record_id"],
    )
    op.create_index(
        "ix_spatial_validation_issues_issue_type", "spatial_validation_issues", ["issue_type"]
    )
    op.create_index(
        "ix_spatial_validation_issues_severity", "spatial_validation_issues", ["severity"]
    )
    op.create_index(
        "ix_spatial_validation_issues_review_status",
        "spatial_validation_issues",
        ["review_status"],
    )

    op.create_table(
        "spatial_risk_indicators",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "land_record_id",
            sa.Integer(),
            sa.ForeignKey("land_records.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("risk_category", sa.String(length=64), nullable=False),
        sa.Column("severity", sa.String(length=24), nullable=False),
        sa.Column("explanation", sa.Text(), nullable=False),
        sa.Column("spatial_evidence", sa.JSON(), nullable=False),
        sa.Column(
            "related_document_id",
            sa.Integer(),
            sa.ForeignKey("land_documents.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("review_recommendation", sa.String(length=280), nullable=False),
        sa.Column(
            "verification_status",
            sa.String(length=32),
            nullable=False,
            server_default="pending_review",
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_spatial_risk_indicators_id", "spatial_risk_indicators", ["id"])
    op.create_index(
        "ix_spatial_risk_indicators_land_record_id",
        "spatial_risk_indicators",
        ["land_record_id"],
    )
    op.create_index(
        "ix_spatial_risk_indicators_risk_category", "spatial_risk_indicators", ["risk_category"]
    )
    op.create_index(
        "ix_spatial_risk_indicators_severity", "spatial_risk_indicators", ["severity"]
    )
    op.create_index(
        "ix_spatial_risk_indicators_verification_status",
        "spatial_risk_indicators",
        ["verification_status"],
    )


def downgrade() -> None:
    dialect_name = op.get_bind().dialect.name

    op.drop_index("ix_spatial_risk_indicators_verification_status", table_name="spatial_risk_indicators")
    op.drop_index("ix_spatial_risk_indicators_severity", table_name="spatial_risk_indicators")
    op.drop_index("ix_spatial_risk_indicators_risk_category", table_name="spatial_risk_indicators")
    op.drop_index("ix_spatial_risk_indicators_land_record_id", table_name="spatial_risk_indicators")
    op.drop_index("ix_spatial_risk_indicators_id", table_name="spatial_risk_indicators")
    op.drop_table("spatial_risk_indicators")

    op.drop_index("ix_spatial_validation_issues_review_status", table_name="spatial_validation_issues")
    op.drop_index("ix_spatial_validation_issues_severity", table_name="spatial_validation_issues")
    op.drop_index("ix_spatial_validation_issues_issue_type", table_name="spatial_validation_issues")
    op.drop_index("ix_spatial_validation_issues_land_record_id", table_name="spatial_validation_issues")
    op.drop_index("ix_spatial_validation_issues_id", table_name="spatial_validation_issues")
    op.drop_table("spatial_validation_issues")

    op.drop_index("ix_document_parcel_matches_match_status", table_name="document_parcel_matches")
    op.drop_index("ix_document_parcel_matches_land_record_id", table_name="document_parcel_matches")
    op.drop_index("ix_document_parcel_matches_document_id", table_name="document_parcel_matches")
    op.drop_index("ix_document_parcel_matches_id", table_name="document_parcel_matches")
    op.drop_table("document_parcel_matches")

    op.drop_index("ix_land_record_history_effective_date", table_name="land_record_history")
    op.drop_index("ix_land_record_history_land_record_id", table_name="land_record_history")
    op.drop_index("ix_land_record_history_id", table_name="land_record_history")
    op.drop_table("land_record_history")

    if dialect_name == "postgresql":
        op.execute("DROP INDEX IF EXISTS ix_parcels_geometry_gist")
        op.execute("DROP INDEX IF EXISTS ix_land_records_geometry_gist")
    else:
        op.drop_index("ix_land_records_spatial_lookup", table_name="land_records")

    with op.batch_alter_table("land_records") as batch_op:
        batch_op.drop_index("ix_land_records_subdivision_number")
        batch_op.drop_column("official_boundary_source")
        batch_op.drop_column("subdivision_number")
