"""Phase 04 document intelligence tables and binary storage metadata

Revision ID: 0004_phase04_document_intelligence
Revises: 0003_phase03_dashboards
Create Date: 2026-12-08
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0004_phase04_document_intelligence"
down_revision: Union[str, None] = "0003_phase03_dashboards"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("land_documents") as batch_op:
        batch_op.alter_column("land_record_id", existing_type=sa.Integer(), nullable=True)
        batch_op.add_column(sa.Column("original_filename", sa.String(length=255), nullable=True))
        batch_op.add_column(
            sa.Column(
                "mime_type",
                sa.String(length=120),
                nullable=False,
                server_default="application/pdf",
            )
        )
        batch_op.add_column(
            sa.Column(
                "storage_backend",
                sa.String(length=32),
                nullable=False,
                server_default="local",
            )
        )
        batch_op.add_column(sa.Column("storage_key", sa.String(length=512), nullable=True))
        batch_op.add_column(
            sa.Column(
                "processing_status",
                sa.String(length=32),
                nullable=False,
                server_default="uploaded",
            )
        )
        batch_op.add_column(sa.Column("predicted_document_type", sa.String(length=64), nullable=True))
        batch_op.add_column(sa.Column("classification_confidence", sa.Float(), nullable=True))
        batch_op.add_column(sa.Column("classification_explanation", sa.Text(), nullable=True))
        batch_op.add_column(sa.Column("raw_ocr_text", sa.Text(), nullable=True))
        batch_op.add_column(sa.Column("ocr_confidence", sa.Float(), nullable=True))
        batch_op.add_column(
            sa.Column("detected_languages", sa.JSON(), nullable=False, server_default="[]")
        )
        batch_op.add_column(
            sa.Column(
                "review_status",
                sa.String(length=32),
                nullable=False,
                server_default="unreviewed",
            )
        )
        batch_op.add_column(
            sa.Column(
                "updated_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            )
        )
        batch_op.create_index("ix_land_documents_document_hash", ["document_hash"], unique=False)
        batch_op.create_index(
            "ix_land_documents_processing_status", ["processing_status"], unique=False
        )
        batch_op.create_index("ix_land_documents_review_status", ["review_status"], unique=False)

    op.create_table(
        "document_processing_jobs",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "document_id",
            sa.Integer(),
            sa.ForeignKey("land_documents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="queued"),
        sa.Column("ocr_engine", sa.String(length=48), nullable=False, server_default="auto"),
        sa.Column("pages_processed", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("preprocessing_applied", sa.JSON(), nullable=False),
        sa.Column("dependency_warning", sa.Text(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_document_processing_jobs_id", "document_processing_jobs", ["id"])
    op.create_index(
        "ix_document_processing_jobs_document_id", "document_processing_jobs", ["document_id"]
    )
    op.create_index("ix_document_processing_jobs_status", "document_processing_jobs", ["status"])

    op.create_table(
        "document_ocr_pages",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "document_id",
            sa.Integer(),
            sa.ForeignKey("land_documents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("page_number", sa.Integer(), nullable=False),
        sa.Column("ocr_engine", sa.String(length=48), nullable=False),
        sa.Column("raw_text", sa.Text(), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("detected_language", sa.String(length=32), nullable=False),
        sa.Column("low_confidence_flag", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("preprocessing_metrics", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_document_ocr_pages_id", "document_ocr_pages", ["id"])
    op.create_index("ix_document_ocr_pages_document_id", "document_ocr_pages", ["document_id"])

    op.create_table(
        "extracted_land_fields",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "document_id",
            sa.Integer(),
            sa.ForeignKey("land_documents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("field_key", sa.String(length=64), nullable=False),
        sa.Column("field_label", sa.String(length=120), nullable=False),
        sa.Column("normalized_value", sa.Text(), nullable=True),
        sa.Column("original_ocr_value", sa.Text(), nullable=True),
        sa.Column("corrected_value", sa.Text(), nullable=True),
        sa.Column("confidence", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("is_low_confidence", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("source_page", sa.Integer(), nullable=True),
        sa.Column("text_evidence", sa.Text(), nullable=True),
        sa.Column("manually_corrected", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_extracted_land_fields_id", "extracted_land_fields", ["id"])
    op.create_index("ix_extracted_land_fields_document_id", "extracted_land_fields", ["document_id"])
    op.create_index("ix_extracted_land_fields_field_key", "extracted_land_fields", ["field_key"])

    op.create_table(
        "document_comparison_results",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "created_by_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("document_ids", sa.JSON(), nullable=False),
        sa.Column("field_matrix", sa.JSON(), nullable=False),
        sa.Column("summary", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_document_comparison_results_id", "document_comparison_results", ["id"])
    op.create_index(
        "ix_document_comparison_results_created_by_id",
        "document_comparison_results",
        ["created_by_id"],
    )

    op.create_table(
        "duplicate_matches",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "source_document_id",
            sa.Integer(),
            sa.ForeignKey("land_documents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "matched_document_id",
            sa.Integer(),
            sa.ForeignKey("land_documents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("match_category", sa.String(length=32), nullable=False),
        sa.Column("similarity_score", sa.Float(), nullable=False),
        sa.Column("match_reasons", sa.JSON(), nullable=False),
        sa.Column(
            "review_status", sa.String(length=32), nullable=False, server_default="pending_review"
        ),
        sa.Column(
            "reviewed_by_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_duplicate_matches_id", "duplicate_matches", ["id"])
    op.create_index("ix_duplicate_matches_source_document_id", "duplicate_matches", ["source_document_id"])
    op.create_index(
        "ix_duplicate_matches_matched_document_id", "duplicate_matches", ["matched_document_id"]
    )
    op.create_index("ix_duplicate_matches_match_category", "duplicate_matches", ["match_category"])

    op.create_table(
        "document_risk_indicators",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "document_id",
            sa.Integer(),
            sa.ForeignKey("land_documents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("risk_category", sa.String(length=64), nullable=False),
        sa.Column("severity", sa.String(length=24), nullable=False),
        sa.Column("risk_score", sa.Float(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("supporting_references", sa.JSON(), nullable=False),
        sa.Column("ocr_confidence", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("recommended_action", sa.String(length=240), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_document_risk_indicators_id", "document_risk_indicators", ["id"])
    op.create_index(
        "ix_document_risk_indicators_document_id", "document_risk_indicators", ["document_id"]
    )
    op.create_index(
        "ix_document_risk_indicators_risk_category", "document_risk_indicators", ["risk_category"]
    )

    op.create_table(
        "document_review_history",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "document_id",
            sa.Integer(),
            sa.ForeignKey("land_documents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "reviewer_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("reviewer_email", sa.String(length=255), nullable=False),
        sa.Column("reviewer_role", sa.String(length=32), nullable=False),
        sa.Column("action", sa.String(length=64), nullable=False),
        sa.Column("field_corrections", sa.JSON(), nullable=False),
        sa.Column("comments", sa.Text(), nullable=True),
        sa.Column("previous_review_status", sa.String(length=32), nullable=False),
        sa.Column("new_review_status", sa.String(length=32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_document_review_history_id", "document_review_history", ["id"])
    op.create_index(
        "ix_document_review_history_document_id", "document_review_history", ["document_id"]
    )


def downgrade() -> None:
    op.drop_index("ix_document_review_history_document_id", table_name="document_review_history")
    op.drop_index("ix_document_review_history_id", table_name="document_review_history")
    op.drop_table("document_review_history")

    op.drop_index("ix_document_risk_indicators_risk_category", table_name="document_risk_indicators")
    op.drop_index("ix_document_risk_indicators_document_id", table_name="document_risk_indicators")
    op.drop_index("ix_document_risk_indicators_id", table_name="document_risk_indicators")
    op.drop_table("document_risk_indicators")

    op.drop_index("ix_duplicate_matches_match_category", table_name="duplicate_matches")
    op.drop_index("ix_duplicate_matches_matched_document_id", table_name="duplicate_matches")
    op.drop_index("ix_duplicate_matches_source_document_id", table_name="duplicate_matches")
    op.drop_index("ix_duplicate_matches_id", table_name="duplicate_matches")
    op.drop_table("duplicate_matches")

    op.drop_index(
        "ix_document_comparison_results_created_by_id",
        table_name="document_comparison_results",
    )
    op.drop_index("ix_document_comparison_results_id", table_name="document_comparison_results")
    op.drop_table("document_comparison_results")

    op.drop_index("ix_extracted_land_fields_field_key", table_name="extracted_land_fields")
    op.drop_index("ix_extracted_land_fields_document_id", table_name="extracted_land_fields")
    op.drop_index("ix_extracted_land_fields_id", table_name="extracted_land_fields")
    op.drop_table("extracted_land_fields")

    op.drop_index("ix_document_ocr_pages_document_id", table_name="document_ocr_pages")
    op.drop_index("ix_document_ocr_pages_id", table_name="document_ocr_pages")
    op.drop_table("document_ocr_pages")

    op.drop_index("ix_document_processing_jobs_status", table_name="document_processing_jobs")
    op.drop_index("ix_document_processing_jobs_document_id", table_name="document_processing_jobs")
    op.drop_index("ix_document_processing_jobs_id", table_name="document_processing_jobs")
    op.drop_table("document_processing_jobs")

    with op.batch_alter_table("land_documents") as batch_op:
        batch_op.drop_index("ix_land_documents_review_status")
        batch_op.drop_index("ix_land_documents_processing_status")
        batch_op.drop_index("ix_land_documents_document_hash")
        batch_op.drop_column("updated_at")
        batch_op.drop_column("review_status")
        batch_op.drop_column("detected_languages")
        batch_op.drop_column("ocr_confidence")
        batch_op.drop_column("raw_ocr_text")
        batch_op.drop_column("classification_explanation")
        batch_op.drop_column("classification_confidence")
        batch_op.drop_column("predicted_document_type")
        batch_op.drop_column("processing_status")
        batch_op.drop_column("storage_key")
        batch_op.drop_column("storage_backend")
        batch_op.drop_column("mime_type")
        batch_op.drop_column("original_filename")
        batch_op.alter_column("land_record_id", existing_type=sa.Integer(), nullable=False)
