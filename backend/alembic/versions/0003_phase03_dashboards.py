"""Phase 03 land records, documents, verification queue, notifications, and audit logs

Revision ID: 0003_phase03_dashboards
Revises: 0002_phase02_auth_users
Create Date: 2026-12-08
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from app.db.types import GeoGeometry

revision: str = "0003_phase03_dashboards"
down_revision: Union[str, None] = "0002_phase02_auth_users"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "land_records",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "owner_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("survey_number", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("state", sa.String(length=80), nullable=False),
        sa.Column("district", sa.String(length=80), nullable=False),
        sa.Column("taluk", sa.String(length=80), nullable=False),
        sa.Column("village", sa.String(length=120), nullable=False),
        sa.Column("extent_acres", sa.Float(), nullable=False),
        sa.Column("extent_hectares", sa.Float(), nullable=False),
        sa.Column("land_type", sa.String(length=40), nullable=False, server_default="agricultural"),
        sa.Column("ownership_summary", sa.String(length=240), nullable=False),
        sa.Column(
            "verification_status",
            sa.String(length=32),
            nullable=False,
            server_default="pending",
        ),
        sa.Column("risk_score", sa.Float(), nullable=False, server_default="0.12"),
        sa.Column("risk_level", sa.String(length=24), nullable=False, server_default="low"),
        sa.Column("is_synthetic_demo", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("geometry", GeoGeometry(geometry_type="GEOMETRY", srid=4326), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_land_records_id", "land_records", ["id"], unique=False)
    op.create_index("ix_land_records_owner_id", "land_records", ["owner_id"], unique=False)
    op.create_index("ix_land_records_survey_number", "land_records", ["survey_number"], unique=True)
    op.create_index("ix_land_records_state", "land_records", ["state"], unique=False)
    op.create_index("ix_land_records_district", "land_records", ["district"], unique=False)
    op.create_index(
        "ix_land_records_verification_status", "land_records", ["verification_status"], unique=False
    )
    op.create_index("ix_land_records_risk_level", "land_records", ["risk_level"], unique=False)

    op.create_table(
        "land_documents",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "land_record_id",
            sa.Integer(),
            sa.ForeignKey("land_records.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "uploaded_by_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("document_type", sa.String(length=64), nullable=False),
        sa.Column("file_name", sa.String(length=255), nullable=False),
        sa.Column("file_size_bytes", sa.Integer(), nullable=False, server_default="1024"),
        sa.Column("document_hash", sa.String(length=64), nullable=False),
        sa.Column("extracted_fields", sa.JSON(), nullable=False),
        sa.Column(
            "comparison_status",
            sa.String(length=32),
            nullable=False,
            server_default="pending_review",
        ),
        sa.Column("uploaded_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_land_documents_id", "land_documents", ["id"], unique=False)
    op.create_index(
        "ix_land_documents_land_record_id", "land_documents", ["land_record_id"], unique=False
    )
    op.create_index(
        "ix_land_documents_uploaded_by_id", "land_documents", ["uploaded_by_id"], unique=False
    )

    op.create_table(
        "verification_requests",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("request_code", sa.String(length=48), nullable=False),
        sa.Column(
            "land_record_id",
            sa.Integer(),
            sa.ForeignKey("land_records.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "citizen_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="pending"),
        sa.Column("priority", sa.String(length=24), nullable=False, server_default="normal"),
        sa.Column("ai_risk_indicators", sa.JSON(), nullable=False),
        sa.Column("review_comments", sa.Text(), nullable=True),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_verification_requests_id", "verification_requests", ["id"], unique=False)
    op.create_index(
        "ix_verification_requests_request_code",
        "verification_requests",
        ["request_code"],
        unique=True,
    )
    op.create_index(
        "ix_verification_requests_land_record_id",
        "verification_requests",
        ["land_record_id"],
        unique=False,
    )
    op.create_index(
        "ix_verification_requests_citizen_id",
        "verification_requests",
        ["citizen_id"],
        unique=False,
    )
    op.create_index(
        "ix_verification_requests_status", "verification_requests", ["status"], unique=False
    )
    op.create_index(
        "ix_verification_requests_priority", "verification_requests", ["priority"], unique=False
    )

    op.create_table(
        "officer_assignments",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "verification_request_id",
            sa.Integer(),
            sa.ForeignKey("verification_requests.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "officer_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "assigned_by_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("district", sa.String(length=80), nullable=False),
        sa.Column("assigned_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.create_index("ix_officer_assignments_id", "officer_assignments", ["id"], unique=False)
    op.create_index(
        "ix_officer_assignments_verification_request_id",
        "officer_assignments",
        ["verification_request_id"],
        unique=True,
    )
    op.create_index(
        "ix_officer_assignments_officer_id", "officer_assignments", ["officer_id"], unique=False
    )
    op.create_index(
        "ix_officer_assignments_district", "officer_assignments", ["district"], unique=False
    )

    op.create_table(
        "notifications",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("message", sa.String(length=500), nullable=False),
        sa.Column("category", sa.String(length=32), nullable=False, server_default="verification"),
        sa.Column("is_read", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_notifications_id", "notifications", ["id"], unique=False)
    op.create_index("ix_notifications_user_id", "notifications", ["user_id"], unique=False)
    op.create_index("ix_notifications_created_at", "notifications", ["created_at"], unique=False)

    op.create_table(
        "audit_logs",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "actor_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("actor_email", sa.String(length=255), nullable=False),
        sa.Column("actor_role", sa.String(length=32), nullable=False),
        sa.Column("action", sa.String(length=80), nullable=False),
        sa.Column("target_type", sa.String(length=64), nullable=False),
        sa.Column("target_id", sa.String(length=64), nullable=False),
        sa.Column("details", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_audit_logs_id", "audit_logs", ["id"], unique=False)
    op.create_index("ix_audit_logs_actor_id", "audit_logs", ["actor_id"], unique=False)
    op.create_index("ix_audit_logs_action", "audit_logs", ["action"], unique=False)
    op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_audit_logs_created_at", table_name="audit_logs")
    op.drop_index("ix_audit_logs_action", table_name="audit_logs")
    op.drop_index("ix_audit_logs_actor_id", table_name="audit_logs")
    op.drop_index("ix_audit_logs_id", table_name="audit_logs")
    op.drop_table("audit_logs")

    op.drop_index("ix_notifications_created_at", table_name="notifications")
    op.drop_index("ix_notifications_user_id", table_name="notifications")
    op.drop_index("ix_notifications_id", table_name="notifications")
    op.drop_table("notifications")

    op.drop_index("ix_officer_assignments_district", table_name="officer_assignments")
    op.drop_index("ix_officer_assignments_officer_id", table_name="officer_assignments")
    op.drop_index("ix_officer_assignments_verification_request_id", table_name="officer_assignments")
    op.drop_index("ix_officer_assignments_id", table_name="officer_assignments")
    op.drop_table("officer_assignments")

    op.drop_index("ix_verification_requests_priority", table_name="verification_requests")
    op.drop_index("ix_verification_requests_status", table_name="verification_requests")
    op.drop_index("ix_verification_requests_citizen_id", table_name="verification_requests")
    op.drop_index("ix_verification_requests_land_record_id", table_name="verification_requests")
    op.drop_index("ix_verification_requests_request_code", table_name="verification_requests")
    op.drop_index("ix_verification_requests_id", table_name="verification_requests")
    op.drop_table("verification_requests")

    op.drop_index("ix_land_documents_uploaded_by_id", table_name="land_documents")
    op.drop_index("ix_land_documents_land_record_id", table_name="land_documents")
    op.drop_index("ix_land_documents_id", table_name="land_documents")
    op.drop_table("land_documents")

    op.drop_index("ix_land_records_risk_level", table_name="land_records")
    op.drop_index("ix_land_records_verification_status", table_name="land_records")
    op.drop_index("ix_land_records_district", table_name="land_records")
    op.drop_index("ix_land_records_state", table_name="land_records")
    op.drop_index("ix_land_records_survey_number", table_name="land_records")
    op.drop_index("ix_land_records_owner_id", table_name="land_records")
    op.drop_index("ix_land_records_id", table_name="land_records")
    op.drop_table("land_records")
