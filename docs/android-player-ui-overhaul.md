# Android playback and UI overhaul

## Intent
Make Movie Library Android feel like a polished Persian-first cinema companion and remove the current indefinite-loading playback experience.

## Goals
- Play the same authenticated source URL that the member-facing website exposes, instead of routing in-app playback through an extra Worker streaming hop.
- Keep member authentication at the API boundary: stream URLs are returned only by the authenticated film-details endpoint. Keep the existing protected proxy for DownloadManager downloads.
- Provide clear player state, bounded connection/read waits, actionable error/retry feedback, and an external-player handoff for device-installed players.
- Improve visual consistency with a restrained cinematic palette, explicit RTL layout, Material 3 surfaces, clear typography, consistent spacing, and stronger navigation/header/card hierarchy.
- Preserve all current screens and behaviors: discovery, browsing/search/filters, details, account, watchlist, collections, GitHub/email auth, rating/comments, and downloads.
- Produce Release APK only.

## Approaches considered
1. Keep the Worker proxy as the in-app playback source and tune ExoPlayer. Rejected as the primary route because it adds a network hop and is not the URL the user confirms plays quickly in MX Player.
2. Use the original authenticated source URL directly in Media3, with explicit timeout/state feedback and an external-player fallback. Selected: it matches the successful website-to-MX path and removes an unnecessary proxy hop while preserving the authenticated API gate.
3. Replace Media3 with LibVLC. Deferred: it adds a large native dependency and lifecycle/licensing/build complexity; direct-source playback should be validated first.

## Design
- Keep Kotlin, Jetpack Compose, and Material 3.
- Apply a cohesive dark cinematic palette (deep navy surfaces, restrained violet primary, cyan secondary), explicit RTL, consistent rounded surfaces, and clearer spacing and typography.
- Keep existing navigation and features; improve header, navigation, film rows, and playback screen rather than replacing working product flows.
- The player starts with Media3, shows a finite loading state, provides retry/error details, and offers Android's app chooser using the same authenticated source URL if the in-app engine cannot start.

## Constraints and non-goals
- Do not change the website or D1 schema.
- Do not expose source URLs to guests; they remain part of the authenticated details response only.
- Downloads continue through the existing authenticated Worker stream endpoint.
- Do not add background jobs or recurring Cloudflare operations.
- No Debug APK; Release only.
