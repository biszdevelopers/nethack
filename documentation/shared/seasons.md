# YAML Event Settings and Season Identity

Event settings are a singleton YAML document; PostgreSQL settings are completely ignored. The existing database schema and stored rows remain unchanged. Season IDs/names, active-season identity, teams, memberships, projects, scores, and immutable evaluation rubrics still belong to PostgreSQL.

## Source configuration

```dotenv
YAML_SOURCE_HACKATHON=remote
HACKATHON_CONFIG_PATH=https://assets.bisz.dev/<path-to-your-event.yml>
```

Replace the placeholder with the exact uploaded file URL. Only HTTPS on `assets.bisz.dev` is accepted, with no credentials, fragments, custom ports, or redirects. `YAML_SOURCE_HACKATHON=local` is the default; its path defaults to root `HACKATHON.yml`. `database` mode is rejected. Restart after changing environment variables.

## Startup and background refresh

The Nitro startup plugin awaits the first validated YAML load before accepting requests. If the initial source load fails, startup reads a validated disk backup matching the exact configured source. Startup fails if both are unusable. PostgreSQL is never a fallback. The active snapshot lives in RAM; the backup lives on disk.

Every 10 minutes, a background timer attempts a refresh independently of traffic. One fetch runs at a time. Reads immediately return the existing snapshot while it is pending. Every successful sync attempts to atomically replace the disk backup and then replaces RAM with the complete, validated document. Network, HTTP, size, or validation failures retain the previous snapshot until the next scheduled attempt. Requests perform no network or file I/O; one snapshot stays pinned throughout each request. Shutdown cancels the timer. Each process has its own RAM cache. Disk fallback is used only at startup, so a failed refresh never rolls RAM back to an older disk snapshot.

`HACKATHON_CACHE_PATH` controls the disk backup path, default `assets/hackathon-config-cache.yml`. The backup envelope contains the validated configuration, timestamp, and a hash binding it to its URL/file source. Temporary files are renamed over the destination only after a complete write; invalid or mismatched backups are rejected. If a disk write fails, valid RAM and the previous backup remain usable and a warning is logged. Preserve the file with runtime assets.

YAML is limited to 64 KiB, remote requests to five seconds. Dates accept epoch milliseconds or ISO 8601 with offsets. Historical `voting_*` keys display as judging dates. State transitions remain manual. All live event copy comes from required `event_title`, `event_description`, `theme_name`, and `theme_description` fields plus the optional `announcement`.

## Database boundary

Season reads select only IDs, archive names, active identity, and grading metadata from PostgreSQL, then overlay singleton event settings from RAM. The active event title and description come from YAML; a season's stored name remains only its historical archive identity. All publication and visibility switches come from YAML, and old stored event-setting columns are never selected or used by live reads. The configuration flow does not write or migrate the `hackathon` table or season setting columns.

Existing grading behavior is retained: an optional YAML rubric is materialized into immutable PostgreSQL versions for the active season, with previous drafts/evaluations pinned to their versions. This is grading data, not a source of live event switches. Inactive historical rubric records are preserved. Trusted database operations still choose the active season identity; no moderator portal is restored.
