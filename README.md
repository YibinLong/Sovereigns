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

Run `npm run dev` and open the printed address. Click a piece, then a highlighted destination. Both players share the same screen. The circular arrow flips the board.

While the court loads, choose **Play now on Map** to move immediately or **Invite friend** to create an online room. The game stays on Map until you select a 3D view. The same move history, board orientation and selected square carry over.

- **General** starts at a tactical angle. Drag sideways to orbit or down to approach an overhead view. Click General again to recenter. The numbers and letters follow the rim. Gold corners mark the last move’s origin and a full gold frame marks its destination. Hide both marks and coordinates in Settings. Select a champion to see gold move rings and red capture rings.
- **Map** shows the same match as a flat board with instant moves. Use the arrow keys to move focus and Enter or Space to select a square. You can also click. Files and ranks follow the board when flipped. A red ring indicates a capture and a red square marks the threatened or defeated king. Switch views mid-selection to finish a move in 3D. If the main court model fails to load, Map opens automatically. Reload to retry 3D. If the browser loses its graphics context during play, continue on Map. The 3D buttons become available again when the browser restores graphics. Select a camera when you are ready to return.
- **Throne** faces the opposing Sovereign and includes the reserves. Click the tiles to play when a foreground figure overlaps the next rank. With Epic or Classic tempo, the near Sovereign signals an accepted order by raising two fingers. Close-ups hide the throne. Enable the steady camera in Settings to keep the wide view during combat.
- **Mortal** faces your own Sovereign from among the ranks. Drag to look around and use the arrow keys to step between squares. This is an exploration view. Board clicks cannot play moves. Press Escape to resume play or select a perspective. A new move from the log or a remote opponent returns the camera to General.

Run `npm run build` followed by `npm run e2e` for a production smoke test using installed Chrome on Windows. The Playwright server uses port 4197.

The original distant valley matte in public/valley.png was generated with OpenAI image generation for Sovereigns. Rebuild the 3D terrace and prototype champions with the following command after setting BLENDER_EXE. The GLB is tracked so players and web builds do not need Blender.

~~~powershell
& $env:BLENDER_EXE --background --factory-startup --python-exit-code 1 --python tools/build_scene.py
~~~

For a cavalry close-up, play `Nf3 e5` and set Epic before `Nxe5`. Look for folded forelegs in flight, a nod on landing and a short trot into the captured square. Repeat and skip in midair to check the resting pose. The Blender exporter stores each pivot relative to the piece root. Keep the ForeL, ForeR, HindL and HindR order in `src/world/court.ts` when parenting each Lower joint to its matching upper leg.

To see the bishop's stained-glass ward, play `Nf3 d6 Nd4 Bf5`, select Epic, then play `Nxf5`. Try `d3 Nf6 Bf4 Nd5 a3 Nxf4` from a fresh game for Dawn's gold glass. Classic shortens the sequence. Blitz keeps the simpler glint. Disabling flashes hides the panes and the effects volume controls the glass sound.

For an Epic rook capture, play `a4 d5 Ra3 e5 Re3 Nc6` then `Rxe5+`. Check the stance before contact and the stone chips after it. For castling, play `e4 e5 Nf3 Nc6 Bc4 Bc5` then `O-O`. The rook should pass on the side facing the opposing army from either camera. Rook legs use the same walking solver as pawns with two 0.18 tile links.

For an infantry close-up, play `e4 d5` and set Epic before `exd5`. The defender should lift the shield and brace before contact. Run `node tools/profile.mjs https://sovereigns.valley-of-kings.workers.dev --infantry` to measure an en passant interception followed by captures from both sides. The pawn solver in `src/direction/infantry.ts` assumes two equal leg segments of 0.12 tile each. Keep the hip, knee and ankle pivots in `tools/build_scene.py` aligned with those dimensions.

In **Throne** view the distant Sovereign loads on demand. Flip the board to see the other civilization. The script constructs separate head and mantle meshes around a shared neck pivot. Dawn overlooks domed sanctuaries and Veil overlooks spires. In the Mask and Court meshes, RGB carries pigment and zero vertex alpha identifies cloth for the shader. Keep the depth pass to prevent the back of the mantle from showing through the mist.

Run `node tools/review.mjs https://sovereigns.valley-of-kings.workers.dev` to inspect both sides at 1600 × 900. For a local build, run against the preview URL instead. The script waits for the streamed scene, captures settled color and grayscale images in `.tools/review`, and reports the horizon transfer. Filenames identify the perspective and the seated player. Review backlit silhouettes, the separation of the two ranks, mist edges and hand placement. This uses reduced motion. Check moving cloth, gestures and close-ups separately.

The same export runs `tools/throne.py` for the near hand, sleeve and rail. The mesh uses millimetres converted to metres at export. Keep the red material index, green articulation weight and blue shading channel in the Pigment attribute. The camera-space shader in `src/world/throne.ts` mirrors the geometry and moves the joints. Use `node tools/profile.mjs https://sovereigns.valley-of-kings.workers.dev --throne --steady` to measure captures with the foreground visible.

~~~powershell
& $env:BLENDER_EXE --background --factory-startup --python-exit-code 1 --python tools/sovereigns.py
~~~

## Presentation

A gold rim marks the selected piece. A small diamond marks a legal move. Four red corners mark a capture. In Throne view, legal moves have extra gold marks at the edges so a tall champion can stand in front of the center. Click the destination square even when a piece in front of it obscures the stone.

Use **Tempo** to switch between Epic (directed capture camera), Classic (fixed camera), Blitz (short impact) and Instant. The choice is remembered locally where browser storage is available. System reduced motion takes precedence. Skip or Escape finishes the current move. Playing the next move also settles the last one. The chess state always advances immediately.

## Match log and recovery

Open **Match log** for move history and keyboard entry. Use standard algebraic notation such as Nf3, O-O and bxa8=N, or coordinates such as g1f3 and b7a8n. The side to move may resign locally. Either player may resign online. If the opponent lacks mating material, the confirmation explains why resignation will draw the game. Both players can confirm an agreed draw on the shared screen. When claiming a draw by an intended move, enter the move and choose **Claim with move** instead of Play.

One shared-screen game is saved automatically per browser profile and origin. Reload the same address to continue. New match replaces this slot after confirmation. If storage is unavailable, play can continue in memory. A damaged save is backed up under sovereigns.local.v1.recovery on the next successful replacement. Avoid playing the same local game in multiple tabs.

## Invitation rooms

Use **Invite friend** on the hosted site to create a room as Dawn. Share the one-time link with Veil. Use separate browser profiles for the two players. After joining, bookmark your own room URL and return in the same browser. The URL alone cannot restore your seat if cookies have been cleared. Rooms expire seven days after creation. **Local match** returns to the independent shared-screen save.

After a game, select **Rematch** and **Offer**. The other player can open **Rematch?** to accept or decline. Choose **Offer sent** to withdraw a pending offer. Acceptance swaps Dawn and Veil, replaces the move log and resets the battlefield. The room address and original seven-day expiry stay the same. Review the final position before accepting if you want to keep a copy.

Run `npm run build` and then `npm run rooms` to play against a second local browser profile on http://127.0.0.1:8788. The plain Vite dev server only serves local play. The standard `npm run e2e` suite starts a separate Wrangler runtime on port 4197. Set ROOMS_URL to a deployed origin only when intentionally creating live test matches. This runs the room suite against that origin.

The Worker checks origin and routes each room to a SQLite-backed Durable Object. Both guests authenticate through separate HttpOnly, room-scoped cookies. The invitation fragment is removed after redemption. The server serializes moves, validates the seat, assigns a monotonic version even to draw offers, and stores acknowledgments and game state together. Clients receive recoverable snapshots on connect and each accepted command. Opponents never need to wait for a cinematic to finish.

Deploy with `npm run deploy` from a verified checkout and authorized Wrangler session. Review the target name and active account before deploying. No API key or password belongs in this repository.

Use the same checkout for consecutive deployments. The deploy script builds fresh, adds the previous release's hashed JavaScript and CSS to the upload, then updates `.tools/releases/previous.gz` only after Wrangler succeeds. This allows a browser holding the previous HTML to finish loading. A new checkout without that cache starts with one release. Direct Wrangler deployments bypass retention. Keep the cache local and separate for each target. Reload both seats after rules changes.

If the game script fails to load, use **Retry**. The invitation stays in the address until the guest joins. Avoid sharing the address after sending an invitation to its intended recipient.

## Settings

Open **Settings** beside Tempo. Keep the camera steady to retain Epic timing without close-ups. Disable flashes and sparks to hide magical inscriptions, bursts and falling stars while preserving the check markers. Reduce motion skips move animations and pauses ambient action. Your system's reduced-motion preference always takes priority.

In a local match, enable **Flip board after each turn** to face the next player when the move finishes or is skipped. A click that skips and flips the board is consumed. Online seats keep independent camera settings.

## Sound

The first interaction starts audio. Open Settings to adjust music and effects independently or mute both. Preferences stay in the browser. Hidden tabs fade out.

The two original score layers are checked in. To rebuild them from the repository root, run

~~~powershell
python -m venv .tools/sound
.tools/sound/Scripts/python.exe -m pip install -r tools/audio/requirements.txt
.tools/sound/Scripts/python.exe tools/audio/score.py
~~~

The score uses seeded synthesis with no sample library. A dedicated browser worker in src/audio/sounds.ts generates short effects at 32 kHz. The mixer schedules them against the audio clock using the same contact fraction as the capture animation.

## Selection profiling

Run `node tools/selection.mjs` against the preview on port 4173 or append a deployed origin. Chrome alternates between the two center pawns at 1920 × 1080. Each view reports its first selection separately and summarizes 40 more. Times in milliseconds start at the click timestamp. The handler value includes dispatch delay. Submit measures the first WebGL draw using the orderKind shader uniform. Update the probe if the shader contract changes.

Paint uses Chrome Event Timing for the next paint after a click. It is rounded and may exclude events below the reporting threshold. Read the sample count beside each metric. The probe measures browser behavior and cannot measure the physical display.

## Capture profiling

Run `node tools/profile.mjs https://sovereigns.valley-of-kings.workers.dev` with the project Node toolchain. It opens a clean local match in Chrome at 1920 x 1080. It reports the renderer, first playable transfer and browser animation-frame cadence during two Epic knight captures. The optional URL defaults to the Vite preview on port 4173. The measurements cover callback timing, not GPU presentation or display latency.

Add `--throne` to sample WebGL draw calls on twelve stationary frames before the first move. The profiler also counts calls per rendered frame during captures, reports the median and p95 callback gaps, lists the drawing buffer sizes used, and checks that each capture ends at full resolution. Compare runs with the same browser, viewport and GPU load. Other GPU-heavy applications can starve Chrome of rendering time.

The 3D canvas can temporarily render at 80% or 62.5% of its normal width and height during sustained slow motion playback. It stays at least 600 pixels high when the viewport allows it. Controls and the map retain their CSS dimensions. Skipping or finishing restores the full board. To run a controlled slowdown and verify the next move, build first and run `npm run e2e -- resolution.spec.ts`.

## Restart profiling

Run `node tools/restarts.mjs` against the production preview on port 4173 or supply a URL. In a fresh Chrome profile, the script plays 32 four-ply games through the match log in Throne at Instant tempo. Each game includes two captures. After each reset it asks Chrome to collect garbage and samples the JS heap, backing stores, document nodes, listeners and WebGL create/delete counts. The latter measure explicit resource management only. They do not measure GPU memory in bytes.

The default run assigns the notation value directly before submitting. Repeat with `--edit` to include browser editing. In Chrome 159, filling and clearing even a standalone input retained an extra node per edit over 160 edits. Compare the two modes before attributing node growth to board resets.

## Throne reserves

Pass `--throne` to tools/profile.mjs to include the distant armies during captures. The tactical view continues to render on demand. First entry into Throne or Mortal downloads the Sovereigns and starts formation.worker.ts to construct the roads, troops, standards and flocks. The worker transfers its arrays once and exits. In hosts.ts the UV x coordinate selects the kind of animation. Nonnegative values follow the fabric from the pole to the tail, -1 denotes architecture and soldiers, and -2 marks birds. The UV y coordinate is cloth height or a seeded animation phase. Color alpha supplies the motion weight. Keep all four arrays aligned when changing formation.ts.

## Check and endings

A red and gold seal marks the checked king. Brackets mark every attacker. The king turns toward one of them. Epic plays a short surrender after checkmate or resignation. Classic and Blitz keep the camera on the board for the bow. Both kings acknowledge a draw. Use Skip or Escape to settle immediately. Instant and reduced motion go directly to the final position.

For a capture followed by surrender, play `e4 e5 Bc4 Nc6 Qh5 Nf6`, switch to Epic with camera movement enabled and play `Qxf7#`. The queen travels with four guards. The knight at f6 briefly clears the camera's view, then returns. After the capture, the losing king's guard kneels in sequence. Play `f3 e5 g4 Qh4#` from a new game to watch the other army surrender. The guards share a pool with Mortal view and cannot be selected or affect chess rules.

To see both endings, set Epic and enter moves through Match log. Try `f3 e5 g4 Qh4#` for a Veil victory or `e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#` for Dawn. Enter one move at a time. The log can interrupt the previous animation.

## Battlefield history

In General view, play `e4 d5 exd5 Qxd5 Nc3 Qd8 Nf3 e5 Nxe5 Nf6 Nf3 Be7`. Inspect d5 for a scorched seal and a discarded Dawn shield. On e5 look for four hoofprints and a Veil shield. Reload or reconnect to see the same damage. Moving onto either square hides the discarded shield until the square clears again. A new match restores the stone.

## Promotion

Choose a queen, rook, bishop or knight when your pawn reaches the last rank. Escape dismisses the chooser without moving. To see both Sovereigns grant a promotion, play `a4 h5 a5 h4 a6 h3 axb7 hxg2` in a new match, switch to Epic, then enter `b7a8q` and `g2h1n` separately in Match log. Wait for each scene to finish.

## River cities

In Throne, look under the sun for two arched crossings, moving water and a waterfall below the central settlement. Flip the board and check the cliff bases on both edges. In Mortal, turn toward the river and walk between files to check parallax. Reduced motion freezes the water along with the flock.

The formation worker calls buildValley in src/world/valley.ts. The fourth corner repeats the first by reference for a triangular cap. Negative UV x tags in hosts.ts select rock (-3), masonry (-4), windows (-5), river (-6) and cascades (-7). The vertex shader turns these vertices with the seated player. Keep bridge shadows in the river shader aligned with the two deck depths when editing the channel.

## Champion details

Inspect Mortal view from both seats for the raised brow jewels, folded cheek panels and ribbed shoulders. In General view the back of each mantle identifies the role. A pawn wears a single chevron, a knight two, a bishop a diamond, a rook battlements, a queen an eight-pointed star and a king a cross. In tools/build_scene.py the embroidery follows the 32-sided pleated loft. Update stitch() alongside the mantle ring dimensions or fold spacing. The Epic camera reads the full standing height of each template before setting up its joints.

For moving cloth, play e4 e5 Bc4 Nc6 Qh5 Nf6 and switch to Epic for Qxf7#. Watch the queen's star follow the pleats through the turn. Skip mid-flight and check the hem settles immediately. Each champion needs a Mantle node containing cloth and trim. Keep the collar at maximum Y and the back facing positive Z in GLB coordinates.

## Sovereign masks

Rebuild the distant figures with `& $env:BLENDER_EXE -b --factory-startup --python-exit-code 1 -P tools/sovereigns.py`. In the Mask and Court objects, Pigment alpha is a surface identifier. Use 0 for woven fabric, 0.25 for Veil's sky, 0.5 for Dawn's eclipse and 1 for ordinary surfaces. Each triangle needs a single identifier. The foreground Throne mesh uses a different shader and convention.

In Throne view, inspect the far figure from both seats. The lower silver point should meet the clasp without disappearing into the robe. The dark sun should sit inside the gold arcade. Check the slow drift over several seconds with motion enabled, then verify that both effects freeze with reduced motion.

## Long online game

With a built local Worker running, use `node tools/long-room.mjs`. An optional origin argument targets a deployed site and creates one real room. The script plays a fixed 126-ply game through the notation forms in two Chrome contexts, reloads the guest after ply 80 and checks both logs through checkmate. It reports synchronous WebSocket handler times for the last 26 moves with reduced motion enabled. Network transit, subsequent frames and input time are outside this measurement.

## Reserve reactions

In Throne view, enable the steady camera and play e4 d5 exd5 with Epic or Classic timing. After contact the near ranks rally while the other side bows in a wave across the bridges. Turn the board around to see the same response from the other seat. Blitz and Instant omit the capture wave. At a decisive ending the losing standards stay lowered. Both armies incline their colors on a draw. Reduced motion goes straight to the settled pose.

## Music after a major loss

In Epic or Classic, listen to the music recede at impact when a rook or queen falls. For Veil’s descending queen motif play e4 d5 exd5 Qxd5 Nc3 Qc4 Bxc4. For Dawn’s rising motif play e4 e5 Qh5 Nc6 Qg6 hxg6. The chant follows the Music slider. Promotion and final results take priority. Blitz and Instant keep the original short cues.
