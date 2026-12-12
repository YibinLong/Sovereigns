# Sovereigns

[Creative direction](VISION.md) · [Architecture](ARCHITECTURE.md) · [Progress](PROGRESS.md)

## Development on Windows x64

From PowerShell 7 in the repository root, run the following. The optional Blender switch also installs the art toolchain. The script checks archive SHA-256 sums against the publishers’ manifests before extraction. It leaves other Node and Blender installations alone.

~~~powershell
./tools/setup.ps1 -Blender
$env:Path="$pwd\.tools\node-v24.24.0-win-x64;$env:Path"
$env:BLENDER_EXE="$pwd\.tools\blender-4.5.17-windows-x64\blender.exe"
npm.cmd ci
npm.cmd run check
~~~

Set the two environment variables again in new shells. Run checks before opening a PR. Use npm run format for TypeScript formatting.

## Chess rules

The pure TypeScript Match accepts move intents with a unique ID and expected half-move index. Persist the versioned record, then restore by replay to reconstruct position counts and events. A duplicate command returns the original result. Only animate an event if its ply advances the view.

Three repetitions and 100 reversible half-moves make the current position claimable. Five repetitions or 150 reversible half-moves end play automatically. Mate takes precedence. Insufficient material follows chess.js detection. Draw actions and network validation are pending.
