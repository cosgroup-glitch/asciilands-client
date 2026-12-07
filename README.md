# Asciilands Desktop — source for developer review

Unofficial Windows Electron wrapper for the live game at https://asciilands.io/play/ with a bundled HUD/radar extension. Desktop source version 0.1.87; addon version 0.11.54. The game engine is served by the game and is not included here. No endorsement by the game developer is implied.

This source snapshot is supplied for review of desktop client behavior and client-side information exposure/automation. See [DEVELOPER_REVIEW.md](DEVELOPER_REVIEW.md) for entry points. The extension includes gameplay assistance; its inclusion does not establish that its use is permitted by the game.

## Build and run

On Windows with Node.js and npm installed:

```powershell
cd standalone-client
npm.cmd ci
npm.cmd test
npm.cmd run build
```

The portable executable is produced under `standalone-client/dist/0.1.87/AsciilandsDesktop-win32-x64/`. Keep its runtime files together. `npm.cmd start` or `standalone-client/Start Asciilands.cmd` runs the development client. Launching it connects to the live game. The build includes the sibling `hud-mover` folder.

To run the included Node checks from the repository root in PowerShell:

```powershell
$tests = Get-ChildItem hud-mover, standalone-client/test -Filter *.test.cjs | ForEach-Object FullName
node --test $tests
```

Some original tests/renderer checks require downloaded game bundles. Those checks and the bundles are excluded; see [EXPORT_NOTES.md](EXPORT_NOTES.md). Included fixtures do not verify authenticated gameplay. Compatibility with future live game updates is not guaranteed.

## Local data

The running app creates its own profile, login state, extension settings and diagnostics under `%APPDATA%/AsciilandsDesktop`, outside this repository. None of that profile is included. Do not commit profiles, logs, screenshots, crash dumps or diagnostic exports. The source retains local diagnostic features; reviewing a generated report is a separate privacy task.

No license grant has been selected for this snapshot. Third-party dependencies retain their own licenses.
