# High-availability architecture and migration plan

Status: proposed implementation baseline; production cutover is prohibited until all gates pass.

## Non-negotiable invariants

- Preserve every existing user-visible feature, API contract, authorization rule, integration, and stored record.
- Keep the existing Cloudflare Worker available as a first-class runtime, not merely as a redirect to Oracle.
- Build the frontend once from the canonical source and publish the same versioned artifact to both Cloudflare and Oracle.
- Use one authoritative write database at a time. Never allow two independent writable primaries.
- Do not delete, truncate, overwrite, or repurpose the current D1 database during migration.
- Keep the public site disabled until the migration and failover acceptance tests pass.
- Every release must be reversible at the application layer; database migrations must be backward-compatible during rollout.

## Target topology

### Source and release

- GitHub remains the canonical source repository.
- CI runs syntax checks, unit/integration tests, compatibility tests, migration checks, and frontend asset checks.
- One immutable release artifact (commit SHA + release version) is deployed to both runtimes.
- Cloudflare and Oracle have separate deployment jobs and independently retain the last known-good release.
- No credentials, database URLs, OAuth secrets, or encryption keys are committed to Git.

### Application runtimes

- Cloudflare Worker remains a complete application runtime: frontend static assets, API routes, authentication callbacks, MCP/OpenAPI endpoints, media routes, and existing integrations.
- Oracle VM runs the same application/domain logic through a Node.js HTTP adapter and serves the same frontend build through a reverse proxy/static server.
- Shared business logic and API contracts must not depend on Workers-specific APIs. Cloudflare bindings and Oracle infrastructure are isolated behind adapters.
- Frontend uses a small endpoint/health resolver. It prefers the configured primary endpoint, falls back to the alternate endpoint on network/availability failures, applies bounded retries/backoff, and avoids retrying non-transient application responses (400/401/403/404/409/422).
- If the first HTML request cannot reach Cloudflare, JavaScript cannot execute. Initial-page failover therefore requires DNS-level failover or an independently reachable bootstrap hostname. Client-side failover alone is insufficient.

### Database

- Target engine: PostgreSQL, after a verified migration from the current D1/SQLite schema.
- Oracle hosts the initial PostgreSQL primary and the Oracle application runtime.
- Cloudflare Worker accesses PostgreSQL through Hyperdrive; Oracle application accesses the same primary directly over a private/local connection where possible.
- Hyperdrive is connection pooling and optional query caching, not database replication or a backup.
- A separate standby database is required before claiming database-level high availability. Promotion must be fenced so only one primary accepts writes. During promotion, writes are paused; after promotion, both application runtimes must use the promoted primary endpoint.
- Until a tested standby and promotion process exist, Oracle/database outage means the Worker may remain reachable but database-backed features are degraded. Do not claim full failover.
- Current D1 remains intact and is the rollback source until parity, row counts, relational integrity, binary/media checksums, and application tests pass.

### Files and backups

- R2 is the preferred object store for media and encrypted backup archives only after R2 is enabled and tested in the account.
- Current image blobs in D1 must be inventoried and copied with byte-length and checksum verification before any source records are changed.
- Keep independent encrypted database backups outside the primary VM. R2 is not currently enabled; GitHub Actions encrypted artifact workflow PR #62 is still open and requires repository secrets.
- Backups must include database, uploaded/media objects, configuration inventory, and documented restore steps. Test restores into an isolated environment.

### Domain and DNS

- No Cloudflare zone/domain is currently present in the account. The current workers.dev subdomain is disabled.
- A custom domain must be acquired/selected before DNS cutover can be implemented.
- Cloudflare DNS can route normal traffic to the Worker, but DNS caching means record changes are not instantaneous failover.
- For initial HTML delivery failure, use DNS-level health-based failover or a separately operated bootstrap/authoritative DNS path. Do not describe client JavaScript fallback as covering a failure before HTML loads.
- Keep distinct origin endpoints for Worker and Oracle. Avoid changing production DNS until both origins pass external health checks and TLS validation.

## Existing implementation facts to preserve

- Current Worker entry point: `src/index.js`.
- Current API implementation: `src/routes/api.js`.
- Current frontend assets: `public/`, served using the Worker `ASSETS` binding.
- Current database binding: D1 `DB`, database `movie-library-db`.
- Current D1 inventory observed during planning: 38 tables, approximately 61,423,616 bytes; read replication disabled.
- Worker runtime has secrets for GitHub OAuth, redirect URI, owner email, and settings encryption. These must be migrated through secure secret provisioning, never copied into source.
- Existing features include public film discovery/search/filter/sort, admin tools, email and GitHub authentication, account/role/permission management, collections, watchlist/account features, image/media handling, TMDB-related tooling, OpenAPI, MCP, integration tokens, audit logging, and content management. This is a preliminary list; code-level inventory and tests must establish the authoritative feature matrix.

## Current account constraints discovered

- Cloudflare account has no configured DNS zones.
- Cloudflare R2 API reports that R2 must first be enabled in the dashboard.
- No Hyperdrive configurations exist.
- Worker `movie-library` currently has `ASSETS` and D1 `DB` bindings.
- workers.dev is disabled and the site remains intentionally unavailable.
- The current Worker deployment exists; do not alter its routes, settings, bindings, secrets, or deployment during the migration preparation.
- Oracle account/VM access and domain ownership are not available through the current connected tools; infrastructure provisioning cannot be completed until those are connected/provided.

## Implementation phases and acceptance gates

1. **Inventory and protection**
   - Enumerate all routes, frontend features, database tables/indexes/constraints, D1 migrations, secrets, external integrations, image objects, and scheduled/manual jobs.
   - Add regression tests and a feature-to-test matrix.
   - Produce a verified encrypted D1 export and restore it in isolation.
   - Gate: baseline inventory and restore evidence exist.

2. **Portable application boundary**
   - Extract database, object storage, authentication callback/configuration, cache, and static-asset access behind narrow interfaces.
   - Keep current Worker adapters as the first implementation and prove no behavior changes with existing tests.
   - Add Node.js adapter without replacing the Worker.
   - Gate: same contract tests pass against Worker and Node adapters.

3. **PostgreSQL compatibility and migration**
   - Build schema migrations and a repeatable, resumable D1-to-PostgreSQL migration.
   - Preserve IDs, timestamps, relationships, uniqueness, nullable semantics, permissions, sessions/tokens, settings, audit data, and image metadata.
   - Transfer binary media separately with checksums.
   - Gate: row-by-row/aggregate reconciliation and full regression suite pass.

4. **Dual deployment**
   - Deploy same release to isolated Cloudflare and Oracle staging endpoints.
   - Configure secrets independently.
   - Exercise all routes and auth flows on both endpoints.
   - Gate: parity report passes; production remains unchanged.

5. **Client and DNS failover**
   - Add endpoint health checks and transient-failure classification to the frontend/API client.
   - Test primary API failure, alternate API selection, recovery, duplicate-write prevention, and session behavior.
   - Configure domain and DNS failover only after a domain is available and the actual DNS provider supports tested health-based routing.
   - Gate: tests include failure before HTML delivery, after HTML delivery, during API calls, and during writes.

6. **Database standby and disaster recovery**
   - Provision independent standby, replication monitoring, fencing, promotion, re-pointing, and restore automation.
   - Define acceptable RPO/RTO and test primary loss and split-brain prevention.
   - Gate: successful failover and failback drills with reconciled data.

7. **Production cutover**
   - Only after all previous gates pass: enable DNS/traffic gradually, monitor, and retain D1 read-only for a defined rollback window.
   - No D1 deletion until explicit data-retention sign-off and verified backups.

## Important technical safeguards

- Never automatically retry a non-idempotent write unless it has an idempotency key and the server guarantees deduplication.
- Keep authentication cookies valid across both origins: use a shared parent-domain cookie only when a custom domain and compatible security settings are configured; otherwise implement a short-lived, signed cross-origin handoff.
- CORS, CSRF, OAuth redirect URIs, callback URLs, cookie SameSite/Secure settings, and origin validation must be explicitly tested on both origins.
- Cache only public, non-personalized responses. Do not share authenticated responses or admin data through CDN caches.
- Hyperdrive query caching must be disabled for consistency-sensitive queries or explicitly designed for staleness; writes do not automatically invalidate cached reads.
- Do not use D1 as a writable secondary alongside PostgreSQL. That would create divergent data.
- DNS failover is not instantaneous and cannot rescue a browser if authoritative DNS itself is unavailable; multi-provider authoritative DNS or an independent bootstrap domain is a separate design requirement.

## Current execution status

- Planning branch created for this architecture.
- No production resources or data have been changed.
- No Oracle VM, PostgreSQL, Hyperdrive, R2 bucket, custom domain, DNS record, or failover routing has been provisioned.
- PR #62 (encrypted D1 backup workflow) remains open and unmerged.
