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

Three repetitions and 100 reversible half-moves make the current position claimable. Five repetitions or 150 reversible half-moves end play automatically. Mate takes precedence. Insufficient material follows chess.js detection. The current position or an announced legal move can support a claim. The latter remains unplayed when the claim is granted.

## Play and verify

Run `npm run dev` and open the printed address. Click a piece, then a highlighted destination. General is the high angle, Throne is the low angle, and the circular arrow flips the board. Both players share the same screen.

Run `npm run build` followed by `npm run e2e` for a production smoke test using installed Chrome on Windows. The Playwright server uses port 4197.

The original distant valley matte in public/valley.png was generated with OpenAI image generation for Sovereigns. Rebuild the 3D terrace and prototype champions with the following command after setting BLENDER_EXE. The GLB is tracked so players and web builds do not need Blender.

~~~powershell
& $env:BLENDER_EXE --background --factory-startup --python-exit-code 1 --python tools/build_scene.py
~~~

In **Throne** view the distant Sovereign loads on demand. Flip the board to see the other civilization. The script constructs separate head and mantle meshes around a shared neck pivot. Each mask has a crown and the court includes a skyline of spires. The shader reads vertex pigments from the GLB.

~~~powershell
& $env:BLENDER_EXE --background --factory-startup --python-exit-code 1 --python tools/sovereigns.py
~~~

## Presentation

Use **Tempo** to switch between Epic (directed capture camera), Classic (fixed camera), Blitz (short impact) and Instant. The choice is remembered locally where browser storage is available. System reduced motion takes precedence. Skip or Escape finishes the current move. Playing the next move also settles the last one. The chess state always advances immediately.

## Match log and recovery

Open **Match log** for move history and keyboard entry. Use standard algebraic notation such as Nf3, O-O and bxa8=N, or coordinates such as g1f3 and b7a8n. The side to move may resign. Both players can confirm an agreed draw on the shared screen. When claiming a draw by an intended move, enter the move and choose **Claim with move** instead of Play.

One shared-screen game is saved automatically per browser profile and origin. Reload the same address to continue. New match replaces this slot after confirmation. If storage is unavailable, play can continue in memory. A damaged save is backed up under sovereigns.local.v1.recovery on the next successful replacement. Avoid playing the same local game in multiple tabs.
