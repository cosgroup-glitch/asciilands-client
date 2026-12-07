# Developer review guide

These are code review entry points, not proof of a server vulnerability or of live exploitability on the current game build. Start with `hud-mover/manifest.json`: it identifies active scripts and MAIN-world execution. Older boss tracking and spell hotbar files remain historical and are not activated by this manifest.

| Area | Source | Review question |
| --- | --- | --- |
| Loaded/hidden creature information and radar | `game-data.js`, `radar-catalog.js`, `ore-markers.js`, `radar-panel.js` | Does data delivered to the client reveal identities or positions beyond intended visibility? Hidden records can be stale; their presence does not prove a living spawn. |
| Resources and discoveries | `ore-markers.js`, `meteor-watch.js`, `apple-observations.js`, `ochre-observations.js` | Which resource identities, coordinates, remaining stock or timestamps are already exposed? Distinguish explicit metadata, possible drops and historical observations. |
| Forge timing and automation | `forge-timing.js`, `auto-forge.js`, `forge-feedback.js` | Can local timing/state and normal UI actions automate a skill intended to be manual? Review server-side action, timing, equipment and scoring validation. |
| Still assistance | `still-assist.js` | Can readable process state and ordinary controls automate heating/collection? Review server-side action constraints. |
| Other UI assistance | `interaction-picker.js`, `chest-tracker.js`, `town-members.js`, `camera-zoom.js` | Does client-side information or presentation allow unintended selection, awareness or assistance? |
| Desktop architecture | `standalone-client/main.cjs`, `policy.cjs`, `addon-profile.cjs`, `settings-preload.cjs` | Review session isolation, navigation/permission boundaries, extension installation and narrowly scoped settings IPC. |
| Diagnostics/recovery | `renderer-monitor.js`, `game-debug.js`, `transport-state.cjs`, `recovery.cjs`, `diagnostic-store.cjs` | Review bounded local capture, sanitization and recovery behavior. Personal incident reports are excluded. |

Addon paths in this table refer to `hud-mover/`; desktop diagnostic paths refer to `standalone-client/`.

Treat the client as untrusted. UI visibility and a particular official UI sequence cannot alone enforce authorization or gameplay rules. Validate sensitive actions on the server and limit delivered data to what a player is intended to know. Which changes are appropriate requires review of server code and intended game rules, neither of which is established by this source snapshot.
