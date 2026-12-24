# VANTAGE Threat Model

## Assets

- Provider credentials and API keys
- Tenant brand identities and analysis evidence
- Analysis snapshots, action records and audit logs
- Webhook URLs and scheduled report destinations
- OIDC claims and tenant membership

## Trust boundaries

- Browser to API
- API to providers and public web destinations
- API to PostgreSQL, Redis and object storage
- Worker to provider APIs and result storage
- Identity provider to API
- External webhooks to VANTAGE

## Primary threats and controls

| Threat | Control |
|---|---|
| Cross-tenant data access | Tenant claim enforcement, tenant-scoped DB queries, brand access checks |
| Credential theft | Fernet vault or external secret manager, no credential values in responses |
| SSRF / DNS rebinding | Public URL validation, DNS resolution checks, redirect validation |
| JWT forgery or replay | OIDC JWKS validation, issuer/audience checks, short-lived tokens |
| Provider quota exhaustion | Per-provider concurrency limits, retry budgets, circuit breakers |
| Queue poisoning / duplicate work | Idempotency keys, durable queue, job ownership, cancellation markers |
| Malicious webhook targets | URL validation, egress allowlist, signed delivery |
| Supply-chain compromise | Dependency audit, SBOM, container scan, SAST, secret scan |
| Audit-log tampering | Append-only storage, tenant and actor fields, integrity hash |
| Data loss | PostgreSQL backups, object storage, replayable queue jobs |

## Residual risks

- The local/demo mode is intentionally single-user and must never be exposed to untrusted networks.
- External identity provider availability remains a dependency.
- Public URL validation cannot eliminate all DNS rebinding risk without an egress proxy.
- Model/provider output remains probabilistic and must remain labeled as observed, modeled or projected.
