# Export scope and privacy

Prepared December 7, 2026 as a new source-only snapshot with no Git history.

Excluded: original workspace instructions and personal readmes, problem tracker, inspection reports and downloaded game assets, HTML page capture, packaged releases, dependencies, test output/profiles, runtime account data, logs, screenshots and crash reports. The original workspace and installed profile were not changed.

Removed the hardcoded personally observed ore node (area, node identifier and coordinates) and adjusted its test to assert no bundled observation. Removed the unavailable inspection-evidence path from `game-review.json`; public changelog identifiers/hashes remain because they identify public posts, not an account. Runtime-generated IDs and synthetic test identities remain where needed for code behavior or tests.

Replaced historical readmes with source/build/review documentation. No other runtime feature was intentionally removed. Original version numbers identify the source baseline; this is not a new tested portable release.

The following checks were omitted because they depend on excluded downloaded game assets:

- `hud-mover/auto-forge.test.cjs`
- `hud-mover/forge-timing.test.cjs`
- `standalone-client/scripts/check-alchemy-racks.cjs`
- `standalone-client/scripts/check-auto-forge.cjs`
- `standalone-client/scripts/check-build-dock.cjs`
- `standalone-client/scripts/check-camera-zoom.cjs`
- `standalone-client/scripts/check-forge-view.cjs`
- `standalone-client/scripts/check-interaction-picker.cjs`
- `standalone-client/scripts/check-native-ui-scale.cjs`
- `standalone-client/scripts/check-town-members.cjs`

Static privacy scans cannot prove that every string is anonymous. GitHub account identity, repository ownership, commit author/email, and later uploaded files are separate from this snapshot. Use a new repository/history if you want to avoid importing earlier commit metadata. Review your commit identity and account before committing.

Validation: all 77 included Node tests passed. No live game session was launched and no portable release was built. Static scans found no local Windows username/path, personal email address or common credential-token pattern. Matches for credentials were synthetic navigation-rejection tests. No automated scan guarantees complete anonymity.
