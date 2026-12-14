# Sovereigns — solution design and agent handoff

**Planning baseline · 12 December 2026 · Windows desktop**

Read [VISION.md](VISION.md) first. The following design records the original plan and verification targets. Local play and guest rooms are live. See [README.md](README.md) for setup, testing and deployment, and the latest entries in [PROGRESS.md](PROGRESS.md) for evidence and remaining limitations. The inventory below predates the project-local toolchain.

## Runtime as of 14 December 2026

The local session and the Cloudflare room share the TypeScript Match. A room serializes commands in one Durable Object and returns snapshots over WebSockets. The journal and Map can accept input while the dynamic court import is pending. Keep the list of views independent of camera math so a stalled engine cannot stall the controls.

Vite groups Babylon and its WebGL shaders into one lazy engine file. The WebGPU shaders stay separate. The deployed renderer uses WebGL, and WebGPU remains unverified. Both Blender exports use core glTF 2.0. If an export starts using an extension, register its loader in `src/world/gltf.ts` and update the asset tests. Preserve the ability to play with a blocked engine request in `e2e/startup.spec.ts`.

## Scope and tradeoffs

Ship a local, two-player desktop browser game for friends first. Support a private match by invitation next. Keep a path to public access and optional accounts. Favor free tools and assets. Flag an unusually valuable purchase with its cost and benefit for the owner to decide. Keep a simple source and license record. Skip commercial infrastructure, elaborate branding and premature services.

The agent should own setup, code, content generation, testing, visual review, bug fixes and documentation. Design for repeatable unattended builds and easy resumption. Use a single repository with clear module boundaries. Start with one app and add a Worker only when online play arrives.

## Machine inventory

Observed on 12 December 2026. PATH, common install locations, registered programs and selected package lists were checked. Portable tools elsewhere may exist.

| Area | Observed | Implication |
| --- | --- | --- |
| Desktop | Ryzen 7 5700X, 16 GB RAM, RTX 3070 with 8 GiB VRAM | Useful desktop benchmark. Browser GPU acceleration and actual frame rates remain untested. |
| Development | Git 2.46.0, VS Code, WinGet, Node 20.9.0, npm 10.8.2 | Node is below current Vite requirements and end of life. Prefer a project-scoped supported Node 24 LTS patch with its bundled npm. |
| Python | 3.12.0 default, 3.10 also registered | Use a local virtual environment for external scripts. Blender has its own Python. |
| Browsers and art | Chrome, Edge, Firefox and Krita registered | Verify browser capabilities at runtime. No browser sessions were used for this inventory. |
| Missing from checks | Blender, standalone FFmpeg/ffprobe, FluidSynth, Rust/Cargo, wasm-pack, KTX tools, global Wrangler and TypeScript | Add on demand. Local npm dependencies are preferred. No need for Rust or cloud tooling to start. |
| Automation | No project dependencies or standard Playwright browser cache found | Install local test tooling with the first code milestone. Cloudflare account and credentials unverified. |

Before implementation, confirm [Node support](https://nodejs.org/en/about/previous-releases) and [Vite requirements](https://vite.dev/guide/). Pin an exact compatible runtime and lockfile once tested. Prefer a portable toolchain with process-local PATH on Windows to avoid disrupting other projects. Record actual versions and clean checkout instructions. Avoid depending on the agent runtime’s fallback tools.

## Technology choices

| Responsibility | Default | Rationale |
| --- | --- | --- |
| Client | Strict TypeScript, Vite, npm, semantic HTML and CSS over a canvas | Small build surface, native accessible controls and easy static deployment |
| 3D | Modular Babylon.js packages, glTF loader, WebGL 2 baseline and WebGPU where verified | Shared rendering, animation, picking, particles and cameras. Choose backend before scene creation. |
| Chess | chess.js behind a thin rules adapter | Shared legal move validation and history. Match policies remain explicit and testable. |
| Production | Blender background mode with Python, GLB/glTF, KTX2/Basis textures where beneficial | Repeatable geometry, rigging, export and smaller downloads |
| Audio | Web Audio API, pre-rendered loops and samples, optional Python/MIDI, FluidSynth and FFmpeg offline | Local mixing, spatial cues and adaptive score without real-time orchestral synthesis |
| Quality | TypeScript checks, ESLint, formatter, Vitest, Playwright for browser tests | Fast pure tests and reproducible end-to-end coverage |
| Delivery | Cloudflare Workers Static Assets, R2 when needed | Static launch, optional larger content storage |
| Online later | Worker routes, SQLite-backed Durable Object per match, WebSockets and hibernation | One authority per game with recoverable state |
| Optional later | D1 for profiles and history, authentication provider undecided | Guest invitations must work without sign-in |

Keep Rust/WebAssembly optional. Profile first. A CPU-bound crowd simulation or offline generator could justify it. GPU overdraw, excessive draw calls and large downloads need rendering and content changes. Keep a future chess AI behind the same move interface.

## Runtime boundaries

~~~text
DOM controls / keyboard / board picking
                 |
           MatchController ----- local preferences
                 |
           MatchSession
            /         \
     LocalSession    RemoteSession ---- WebSocket ---- match room
          |                                                |
          +----------- same pure rules module -------------+

accepted state + ordered events
          |                     |
       HUD / history       presentation director
                                |
                   board, actors, camera, effects, audio
                                |
                         content manifest
~~~

Proposed layout, introduced only when needed.

~~~text
src/core/          rules adapter, match policy, events, replay
src/session/       local persistence, remote transport, reconciliation
src/app/           composition root, controller, DOM, settings, input
src/world/         Babylon scene, cameras, picking, actors, damage
src/direction/     timelines, animation, sound, cancellation
src/content/       typed manifests, loading, quality variants
worker/            future HTTP routes, room, migrations
art/               editable sources, provenance, generation recipes
tools/             Blender scripts, audio builds, validation
tests/             fixtures, browser flows, visual baselines
~~~

Core has no Babylon, DOM, storage, network or wall-clock dependencies. Supply time explicitly for timed play. UI and world read immutable snapshots. Local and remote sessions expose the same commands, snapshot subscription and ordered results. Keep network messages serializable and validate them at runtime. Avoid a second rules implementation in the renderer.

### Move transaction

Illustrative TypeScript contracts for the first implementation.

~~~ts
type Promotion = "q" | "r" | "b" | "n"
type MoveIntent = {
  id: string
  expectedPly: number
  from: Square
  to: Square
  promotion?: Promotion
}
type MoveAccepted = {
  ply: number
  move: MoveIntent
  san: string
  fenAfter: string
  capture?: { square: Square, piece: Piece }
  rookMove?: { from: Square, to: Square }
  check: boolean
  result?: MatchResult
}
~~~

Use chess.js square and piece types at the adapter boundary. Define explicit match results and reasons. Version save and wire envelopes. A ply is one accepted half-move. Keep a separate monotonically increasing event version for non-move changes such as resignation or draw acceptance.

1. Map picks to canonical squares a1–h8 regardless of camera orientation. Show hints locally. Ask for a promotion choice before submitting. In shared-screen mode offer fixed orientation or a turn-by-turn flip.
2. Session validates identity when online, turn, expected ply, game status and legality. Repeated command IDs return the previous result without replaying effects. Reject stale commands and request resync.
3. Derive capture details from the pre-move position, including the actual captured square for en passant. Include both displacements for castling. Commit history, new state and any clock change together before broadcasting.
4. Update input and HUD immediately. Presentation consumes the accepted event independently. A new move, skip or interruption can terminate the current shot, clear transient effects, restore the camera and reconcile actors to the latest snapshot.
5. Store initial FEN, ordered moves including promotion, outcome, rules version, scene seed and content version. FEN alone loses repetition history. Replay through the rules adapter on load. Cache snapshots only as an optimization. Derive persistent scars from accepted events and seed. Exact visuals may differ between content versions.

Begin untimed. Document the draw policy before claiming competitive rules support. Distinguish claimable draws from automatic results and test the chosen handling. Keep clock decisions authoritative and independent of animation duration.

## Rendering and interaction

- Establish a unit grid with square centers, one coordinate conversion and tests for all 64 squares in both orientations. Use board-plane picking and map champion clicks to their owning square. Exclude decoration from picking.
- Start with a stable general view and a composed throne view. Keep navigation separate from selecting pieces. Use constrained camera ranges, carefully chosen clipping planes and distant scenery at compressed scale. Add ground-level exploration after silhouettes work.
- Probe capability at startup. If WebGPU initialization fails, dispose partial resources and start the WebGL 2 path. Show a usable error or simplified board if graphics are unavailable. On device loss rebuild from match state.
- Reserve detailed rigs for champions and close shots. Use shared materials, instancing, animation LOD, baked illumination, limited shadow casters, impostors and atmospheric layers for reserves and cities. Scale shadows, render resolution, particles and crowd density before sacrificing board clarity.
- Use a typed content manifest keyed by theme, faction, role, action and quality. Keep canonical piece identity separate from its mesh. Use fallbacks for optional missing clips or textures. Load the board and readable pieces first. Stream detail by distance and dispose unused scene resources.
- Compose encounters from reusable attacker, defender, formation, camera, sound and impact cues. Keep one owner of camera transitions. Author a short Blitz beat and an immediate path. Honor reduced motion and skip even during loading. Bound particles, decals and debris per square. Decorative damage never changes legality.

### Performance experiments

Treat these as targets to measure. At 1080p on the inspected desktop aim for 60 FPS during play, roughly 16.7 ms per frame, with 120 FPS as a stretch. Target prompt visible selection feedback within 50 ms locally. Explore a 5–15 MB compressed first playable download with richer assets deferred. Integrated GPUs and phones are later scalability checks.

Measure a full board, a close capture and repeated restarts. Record hardware, browser, backend, viewport, preset, cold-cache transferred bytes, load time, median and p95 frame times, draw calls, active rigs and memory trend. Distinguish hardware rendering from software or headless runs. Reassess targets using a representative scene before multiplying content.

## Art and sound production

Start with the [first concept painting](art/concepts/valley-of-kings.png). Review composition, value structure and scale. Use it as reference for real 3D geometry and lighting. A generated image cannot verify an 8 × 8 board or free camera movement.

For the visual prototype, obtain a stable portable Blender build and pin the version. Run trusted project scripts through Blender’s embedded Python. Example future invocation from the project root, with BLENDER_EXE set to the verified executable path.

~~~powershell
& $env:BLENDER_EXE --background --factory-startup --python-exit-code 1 --python tools/build_scene.py -- --seed 17
~~~

This example is a planned interface. The script does not exist yet. First prove the workflow by exporting one tile and a scale figure, rendering a preview, then loading the GLB in Babylon. Fail on script errors, missing files or invalid dimensions. Record the seed, units, axis conversion, origin, material slots, rig convention and clip names. Test glTF export in-engine since Blender materials may need baking or shader equivalents.

Generate tiles, architecture, terrain, repeated ornaments and LODs procedurally. Use original concepts, modeled or adapted meshes and rigged motion for characters. Prioritize one god silhouette and one convincing encounter. Expect iteration on anatomy, retopology, hands, horse gait and contact timing. Automated previews, turntables, silhouette checks and real-time playback are essential.

Use free materials such as [Poly Haven](https://polyhaven.com/license) and suitable [Mixamo](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) motion where useful. Record source URL, creator, terms and attribution alongside each imported asset. Keep editable sources separate from optimized runtime exports. Validate before publishing any raw asset.

Start audio on a user gesture. Provide mute and independent music/effects controls. Use synchronized stems with crossfades, sparse musical triggers and silence. Schedule against the audio clock and cancel obsolete cues on skip. Combine synthesized wind and resonances with recorded hoof, armor and crowd samples. Test original MIDI sketches rendered offline before paying for orchestration. Check loops, clipping and repetition over a long match.

## Hosting and multiplayer

1. Build static output and verify locally. Cloudflare Workers Static Assets can serve it without a match backend. Use hashed assets and a refreshable manifest. The current per-file cap is 25 MiB. Split bundles or use R2 for larger files. Verify quotas and billing before deployment.
2. Later, create a room via HTTP. Give the creator a private seat and return a shareable, unguessable invitation for the second seat. Redeem once, then remove the token from the displayed URL. Keep reconnect credentials separate from public room IDs. Avoid recording secrets in logs.
3. Route authenticated WebSockets to a single Durable Object per room. Persist seats, moves, versions, command IDs and results in its SQLite storage. Restore after hibernation. Validate origin, message shape, size, rate, seat and turn. Send only game data. Never send private selection, hover or camera events.
4. Reconnect with the last seen version. Return missing events or a complete recoverable snapshot and history. Test duplicate submissions, concurrent joins, refresh, interrupted connections and room expiry. Use server time for any later clocks. Apply retention limits for abandoned rooms.
5. Add optional accounts and a cross-match database only when a real feature needs them. Keep guest games available. Local play must continue to work without Cloudflare or credentials.

## Milestones and verification

| Stage | Deliverable | Evidence for completion |
| --- | --- | --- |
| 0. Planning | These documents and machine inventory | Scope and open work clear. No game yet. |
| 1. Art direction | First Valley of Kings painting created | Review scale, palette, focal hierarchy and legibility against VISION.md |
| 2. Visual prototype | Reproducible setup, one 3D field, two distant gods, representative forces, light and cameras | Clean build, GLB round trip, correct grid, wide and tactical screenshots, initial performance measurements |
| 3. First battle | One repeatable capture with effects, sound, persistent marks and skip | Compare Epic, Blitz and Instant. All end on identical squares, including when interrupted. |
| 4. Local game | All six roles, full standard game, promotion choice, save/resume, orientation, restart | Two players can finish a match. Verify special moves, results, history and recovery. |
| 5. Private online | Guest link, reconnection and authoritative room | Two independent browsers finish a game with different presentation speeds. Verify illegal, stale and duplicate commands. |
| 6. Optional expansion | Replays, richer armies, additional themes, AI or profiles | Prioritize after playing with friends |

For implementation, preserve user changes and keep changes reviewable. Define npm scripts for development, type checking, linting, unit tests, browser tests and production build. Use a locked clean install in verification. Keep generated caches, credentials and large intermediates out of Git.

- **Rules tests** cover pinned pieces, castling through check, en passant exposing check, underpromotion, mate, stalemate, repetition, draw policy and replay equivalence.
- **Browser tests** cover picking from both sides, keyboard input, promotion UI, rapid move/skip, reduced motion, resizing, audio unlock, reload and unavailable optional assets.
- **Visual review** uses seeded scenes, fixed cameras, frozen animation time and consistent lighting. Inspect screenshots and playback for clipping, unreadable ranks, foot sliding and timing. Record unsupported backends as unverified.
- **Handoff** records the latest working milestone, commands run, failures, measurements, changed assumptions and next concrete step. Repeat checks after fixes. Never infer a passing test from a successful build.

## Technical references

[Babylon.js WebGPU](https://doc.babylonjs.com/setup/support/webGPU) · [chess.js](https://github.com/jhlywa/chess.js) · [Blender CLI](https://docs.blender.org/manual/en/latest/advanced/command_line/arguments.html)

[Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [Static asset billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · [Durable Object WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) · [Durable Object pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) · [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
