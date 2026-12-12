"""Phase 06 AI Land Assistant, Land Record Duplicate Candidates, FK alignment, and GIST/lookup indexes

Revision ID: 0006_phase06_security_ai_merge
Revises: 0005_phase05_gis_intelligence
Create Date: 2026-12-10
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0006_phase06_security_ai_merge"
down_revision: Union[str, None] = "0005_phase05_gis_intelligence"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    dialect_name = op.get_bind().dialect.name

    # 1. Align land_documents.land_record_id FK ondelete behavior & lookup indexes
    if dialect_name == "postgresql":
        op.execute(
            """
            DO $$
            DECLARE fk_name text;
            BEGIN
                SELECT tc.constraint_name INTO fk_name
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage kcu
                  ON tc.constraint_name = kcu.constraint_name
                WHERE tc.table_name = 'land_documents'
                  AND tc.constraint_type = 'FOREIGN KEY'
                  AND kcu.column_name = 'land_record_id'
                LIMIT 1;
                IF fk_name IS NOT NULL THEN
                    EXECUTE format('ALTER TABLE land_documents DROP CONSTRAINT %I', fk_name);
                END IF;
                ALTER TABLE land_documents
                  ADD CONSTRAINT fk_land_documents_land_record_id_set_null
                  FOREIGN KEY (land_record_id) REFERENCES land_records(id) ON DELETE SET NULL;
            END $$;
            """
        )
        op.execute(
            "CREATE INDEX IF NOT EXISTS ix_land_record_history_geometry_gist ON land_record_history USING GIST (geometry)"
        )

    op.create_index(
        "ix_land_records_location_lookup",
        "land_records",
        ["district", "village", "survey_number", "subdivision_number"],
    )
    op.create_index(
        "ix_duplicate_matches_pair_lookup",
        "duplicate_matches",
        ["source_document_id", "matched_document_id"],
    )
    op.create_index(
        "ix_extracted_land_fields_doc_key",
        "extracted_land_fields",
        ["document_id", "field_key"],
    )
    op.create_index(
        "ix_document_ocr_pages_doc_page",
        "document_ocr_pages",
        ["document_id", "page_number"],
    )

    # 2. Land record duplicate candidates (human-reviewed merge tracking)
    op.create_table(
        "land_record_duplicate_candidates",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "source_record_id",
            sa.Integer(),
            sa.ForeignKey("land_records.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "candidate_record_id",
            sa.Integer(),
            sa.ForeignKey("land_records.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("match_rule", sa.String(length=64), nullable=False),
        sa.Column("match_reason", sa.Text(), nullable=False),
        sa.Column("confidence_score", sa.Float(), nullable=False),
        sa.Column(
            "review_status", sa.String(length=32), nullable=False, server_default="pending_review"
        ),
        sa.Column(
            "merged_into_record_id",
            sa.Integer(),
            sa.ForeignKey("land_records.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "reviewed_by_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("review_notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index(
        "ix_land_record_duplicate_candidates_id",
        "land_record_duplicate_candidates",
        ["id"],
    )
    op.create_index(
        "ix_land_record_duplicate_candidates_source",
        "land_record_duplicate_candidates",
        ["source_record_id"],
    )
    op.create_index(
        "ix_land_record_duplicate_candidates_candidate",
        "land_record_duplicate_candidates",
        ["candidate_record_id"],
    )
    op.create_index(
        "ix_land_record_duplicate_candidates_status",
        "land_record_duplicate_candidates",
        ["review_status"],
    )

    # 3. AI Land Assistant tables
    op.create_table(
        "ai_conversations",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("language", sa.String(length=16), nullable=False, server_default="en"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ai_conversations_id", "ai_conversations", ["id"])
    op.create_index("ix_ai_conversations_user_id", "ai_conversations", ["user_id"])
    op.create_index("ix_ai_conversations_updated_at", "ai_conversations", ["updated_at"])

    op.create_table(
        "ai_messages",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column(
            "conversation_id",
            sa.Integer(),
            sa.ForeignKey("ai_conversations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("role", sa.String(length=20), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("provider_used", sa.String(length=32), nullable=False, server_default="offline_rag"),
        sa.Column("source_references", sa.JSON(), nullable=False),
        sa.Column("private_records_used", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column(
            "private_consent_granted", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ai_messages_id", "ai_messages", ["id"])
    op.create_index("ix_ai_messages_conversation_id", "ai_messages", ["conversation_id"])
    op.create_index("ix_ai_messages_created_at", "ai_messages", ["created_at"])


def downgrade() -> None:
    dialect_name = op.get_bind().dialect.name

    op.drop_index("ix_ai_messages_created_at", table_name="ai_messages")
    op.drop_index("ix_ai_messages_conversation_id", table_name="ai_messages")
    op.drop_index("ix_ai_messages_id", table_name="ai_messages")
    op.drop_table("ai_messages")

    op.drop_index("ix_ai_conversations_updated_at", table_name="ai_conversations")
    op.drop_index("ix_ai_conversations_user_id", table_name="ai_conversations")
    op.drop_index("ix_ai_conversations_id", table_name="ai_conversations")
    op.drop_table("ai_conversations")

    op.drop_index(
        "ix_land_record_duplicate_candidates_status",
        table_name="land_record_duplicate_candidates",
    )
    op.drop_index(
        "ix_land_record_duplicate_candidates_candidate",
        table_name="land_record_duplicate_candidates",
    )
    op.drop_index(
        "ix_land_record_duplicate_candidates_source",
        table_name="land_record_duplicate_candidates",
    )
    op.drop_index(
        "ix_land_record_duplicate_candidates_id",
        table_name="land_record_duplicate_candidates",
    )
    op.drop_table("land_record_duplicate_candidates")

    op.drop_index("ix_document_ocr_pages_doc_page", table_name="document_ocr_pages")
    op.drop_index("ix_extracted_land_fields_doc_key", table_name="extracted_land_fields")
    op.drop_index("ix_duplicate_matches_pair_lookup", table_name="duplicate_matches")
    op.drop_index("ix_land_records_location_lookup", table_name="land_records")

    if dialect_name == "postgresql":
        op.execute("DROP INDEX IF EXISTS ix_land_record_history_geometry_gist")
