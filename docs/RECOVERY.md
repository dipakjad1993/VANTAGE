# VANTAGE Recovery and Multi-Region Design

## Targets

- Recovery point objective: 15 minutes for PostgreSQL-backed tenant data.
- Recovery time objective: 60 minutes for a regional failure.
- Analysis jobs are durable and replayable from Redis.
- Evidence snapshots and PDFs are stored in object storage.

## Backup strategy

- Automated PostgreSQL snapshots at least every 15 minutes.
- Daily full backup with encrypted off-region copy.
- Immutable object-storage versioning for analysis snapshots.
- Redis persistence and replica backups for queue state.
- Quarterly restore test in an isolated account.

## Recovery sequence

1. Provision the database and restore the latest verified snapshot.
2. Run `alembic upgrade head`.
3. Restore the object-storage bucket or point the app to the replica.
4. Restore Redis queue state or replay pending jobs from the database.
5. Start workers before the web tier.
6. Run `/live`, `/ready`, `/api/v1/meta` and a known-brand smoke test.
7. Validate tenant isolation and credential vault access.

## Multi-region

- Keep PostgreSQL primary/replica in separate regions.
- Use object storage with cross-region replication.
- Use a regional queue with a failover queue or replay from durable job records.
- Keep identity provider endpoints and JWKS cache available.
- Route traffic only after `/ready` succeeds.

## Restore validation

- Confirm no tenant rows are cross-visible.
- Confirm a known brand has its latest snapshot.
- Confirm scheduled reports and webhook destinations are tenant-scoped.
- Confirm credential values are never returned in API responses.
- Confirm the audit log includes the restore event.
