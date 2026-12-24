"""Add tenant isolation tables and brand tenant scope.

Revision ID: 0001_tenant_isolation
Revises:
Create Date: 2026-12-24
"""
from alembic import op
import sqlalchemy as sa


revision = "0001_tenant_isolation"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "tenants" not in tables:
        op.create_table(
            "tenants",
            sa.Column("id", sa.String(length=128), primary_key=True),
            sa.Column("name", sa.String(length=255), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=True),
        )

    brand_columns = {c["name"] for c in inspector.get_columns("brands")}
    if "tenant_id" not in brand_columns:
        op.add_column(
            "brands",
            sa.Column(
                "tenant_id",
                sa.String(length=128),
                nullable=False,
                server_default="local",
            ),
        )

    if "tenant_memberships" not in tables:
        op.create_table(
            "tenant_memberships",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("tenant_id", sa.String(length=128), nullable=False),
            sa.Column("user_id", sa.String(length=255), nullable=False),
            sa.Column("role", sa.String(length=50), nullable=False, server_default="viewer"),
            sa.Column("created_at", sa.DateTime(), nullable=True),
            sa.UniqueConstraint("tenant_id", "user_id", name="uq_tenant_member"),
        )

    op.execute(
        "INSERT INTO tenants (id, name, created_at) "
        "VALUES ('local', 'Local workspace', CURRENT_TIMESTAMP) "
        "ON CONFLICT (id) DO NOTHING"
    )
    op.execute("UPDATE brands SET tenant_id = 'local' WHERE tenant_id IS NULL")

    indexes = {i["name"] for i in inspector.get_indexes("brands")}
    if "ix_brands_tenant_id" not in indexes:
        op.create_index("ix_brands_tenant_id", "brands", ["tenant_id"])


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "ix_brands_tenant_id" in {i["name"] for i in inspector.get_indexes("brands")}:
        op.drop_index("ix_brands_tenant_id", table_name="brands")
    if "tenant_id" in {c["name"] for c in inspector.get_columns("brands")}:
        op.drop_column("brands", "tenant_id")
    if "tenant_memberships" in inspector.get_table_names():
        op.drop_table("tenant_memberships")
    if "tenants" in inspector.get_table_names():
        op.drop_table("tenants")
