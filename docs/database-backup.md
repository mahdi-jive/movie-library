# Database backups

## Automated backup

The `D1 Backup` GitHub Actions workflow runs daily at 03:15 UTC and can also be started manually from **Actions → D1 Backup → Run workflow**.

It exports the complete remote D1 database as SQL, compresses it, encrypts it with AES-256-CBC + PBKDF2, verifies that the encrypted archive can be decrypted and decompressed, and uploads only the encrypted archive and its checksum as a GitHub Actions artifact. Artifacts are retained for 90 days.

The workflow does not run inside the production Worker, does not add Cron Triggers to Cloudflare, and does not change the site's availability.

## Required GitHub Actions secrets

Configure these under **Repository → Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_API_TOKEN`: existing Cloudflare API token, with permission to read/export the target D1 database.
- `BACKUP_ENCRYPTION_KEY`: a long, randomly generated passphrase used only for backup encryption. Keep a separate offline copy. Losing this key makes the backups unrecoverable.

Do not put either secret in the repository or workflow files.

## Restore

1. Download the required artifact from the successful workflow run.
2. Verify it with `sha256sum -c SHA256SUMS`.
3. Decrypt and decompress it locally:

   ```bash
   openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in movie-library.sql.gz.enc -pass env:BACKUP_ENCRYPTION_KEY | gunzip > movie-library.sql
   ```

4. Restore into a separate/empty D1 database first, using Wrangler's D1 execute command with the SQL file. Validate table counts, relationships, indexes, triggers, and application queries before considering a production restore.

Never test a restore by importing over the production database.

## Important limitations

- GitHub Actions artifacts are a first backup destination, not an independent off-site copy. They are in the same GitHub account and expire after 90 days.
- Cloudflare R2 is not enabled for this Cloudflare account yet. Once enabled, add a second encrypted copy to a private R2 bucket and retain a separate copy outside Cloudflare/GitHub.
- A backup export reads the database and can fail if the D1 daily read quota has already been exhausted. A failed workflow must be treated as **no new backup**; check the last successful run rather than assuming the schedule succeeded.
- Run a restore drill monthly against a disposable database. Keep the encryption key separately from the artifacts.
