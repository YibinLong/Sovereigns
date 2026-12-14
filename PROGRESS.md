# Development handoff

## Local 3D prototype

- Project-local Node 24.24.0 and Blender 4.5.17 LTS. See README for setup, export and play commands. The Blender script creates the 8 × 8 terrace and twelve static champion models. Babylon loads the GLB, instances the armies and maps clicks to the shared Match. Distant scenery is a painted backdrop.
- Verified type checking, lint, 11 unit tests, a production build and Chrome play through Fool’s Mate, restart and flipped opening. Inspected both camera angles at 1152 × 720. Vite reports a large Babylon entry chunk. Hardware frame timings remain unmeasured.
- Next visual work: monumental Sovereigns, stronger character silhouettes (especially horses and royalty), animated formations and a repeatable skippable capture. The current flat materials and static poses are early studies. The renderer currently redraws on interaction and loading only.
- Still needed: local recovery, claim and resignation actions, accessible input, presentation settings, sound, online rooms, deployment, performance work and full verification. Follow ARCHITECTURE.md and VISION.md.

## Sovereigns

Dawn and Veil are now separate 3D figures in Throne view. Their independent mask pivots react to committed orders and captures. They are still busts with distant architectural silhouettes. Hands, expressive posture changes, promotion intervention and the final surrender remain to be built. Keep the fast tactical view clear. Next, tackle animated champions, combat and presentation speed.

## First animation pass

The Blender court export separates bases, bodies and shoulder pivots. src/direction uses these rigs for deterministic movement, a first shared capture sequence, a promotion burst, castling paths and persistent cracks. Epic frames captures. Blitz omits the windup. Chrome verified matching post-capture pictures across six playback paths including skips and reduced motion. Type checking, lint, 16 unit tests, production build and 3 browser tests passed.

Next, add reliable local match recovery, result actions and move history, keeping a shared contract for online rooms. Visual work remains substantial. The current animation moves miniature figures with one articulated arm. It needs richer rigs, distinct combat choreography, retinues, audio, camera refinement and lighting work.

## Match log and local recovery

The shared-screen game now restores from a versioned replay plus a validated terminal declaration. Match log includes keyboard entry, history, resignation and draw actions. Tested refresh during animation, cancellation, underpromotion, draw and resignation recovery, stale tabs, damaged records and unavailable storage. 22 unit tests and 6 production Chrome tests passed.

Next, implement authoritative invitation rooms with separate guest credentials, resync and two-browser testing. Local agreement assumes both players share one screen. Online agreement must require two distinct seats. Do not trust a remote declaration or client-provided side. Keep remote state separate from the local save. See the remaining art, audio and performance work above.

## Guest rooms

Wrangler serves static files and one SQLite-backed Durable Object per match. The room creates HttpOnly guest seats, redeems one invitation, and accepts only versioned actions. The server sends a full match snapshot on updates and reconnects. Match log now offers and accepts draws independently. Guest credentials expire after seven days. The local game stays separate.

Verification on the local Workers runtime included 24 unit tests and 10 Chrome tests. Two profiles played through checkmate at different speeds and restored a seat. Two simultaneous redemptions produced one success. A disconnected guest reconnected and a duplicate delivery applied only once. The first public Worker deployment targeted sovereigns.valley-of-kings.workers.dev. Verify live status separately from deployment acceptance.

HTTPS became available after initial certificate provisioning. All four room tests passed on https://sovereigns.valley-of-kings.workers.dev (Worker version 7b474804-edbf-4d31-b24a-0fcec15166a8). On one cold Chrome launch at 1920 × 1080 the RTX 3070 rendered the opening board after approximately 2.5 seconds and 5375 KiB transferred. This is a single observation, not a performance distribution. Next prioritize original adaptive sound, atmospheric animation, character fidelity, combat and sustained frame measurements.

## Adaptive audio

The two 90-second D minor layers share a Web Audio start time. Vespers carries wind, strings and bells. Siege brings in drums and synthesized voices as pieces fall or a king comes under threat. The mix thins again in the endgame. Short procedural effects follow camera orientation and animation timing. Both the mixer and tempo belong to each browser.

Verification included 26 unit tests, 12 Chrome tests and a listen to a recorded in-game capture. Chrome decoded both layers to 90 seconds. Moving initial synthesis to a worker reduced the observed delay from first pointer press to selection cue scheduling from 937 ms to 63 ms on two individual runs. Check repetition over longer sessions and add more variation, pauses after major losses and Sovereign cues as choreography expands. Next focus on the armies, where the current placeholder riders and similar royal silhouettes read poorly at playing distance.

## Medieval champions and cavalry

Rebuilt the twelve champion models in tools/build_scene.py. The rook is now an armored sentinel. The king has a standard, the queen a flared crown, and the bishop a ringed staff. The knight has four articulated leg joints, a three-quarter rest pose, a parabolic leap, and a tracking shot. Regenerate public/court.glb whenever the joint layout changes and keep it in sync with src/world/court.ts.

Checked both back ranks in grayscale, both Throne perspectives, and staged Nf3 e5 Nxe5 in Chrome. Corrected the camera to follow the mount and hid the base in flight. The GLB grew from 2.18 to 2.80 MB. All 27 unit tests and 12 Chrome tests passed. The two Epic captures in tools/profile.mjs each averaged 144 animation callbacks per second at 1080p in one local run on the RTX 3070. Continue refining the stylized miniatures, particularly their rigid torsos and cloth. Supporting formations, atmosphere, more expressive encounter choreography and the Mortal view remain open.

## The armies beyond the terrace

Throne adds 2,184 small soldiers on twelve raised roads, sixteen streaming standards, two flocks of birds and drifting mist around the distant Sovereigns. Each faction has a distinct heraldic motif. General remains still when idle. The optional geometry builds in a worker in parallel with the horizon download. All the reserves share a single indexed mesh. Idle animation is capped at 25 updates per second and stops with reduced motion or a hidden tab.

Verified 28 unit tests, 13 browser tests, both Throne perspectives and the return to General. A Chrome WebGL trace showed a single 509,604-index draw per reserve frame. The left-flank pixel test checks continuing movement, stillness under reduced motion, perspective reversal and recovery. These are distant formations. Close retinues on the playing squares, the Mortal perspective, foreground throne details and more expressive combat still need work.

## Mortal exploration and tactical orbit

General now supports constrained drag and overhead play. Mortal looks back at the home Sovereign from the lanes between squares. It hides the bases and places two escorts with each champion, four with each royal, for 72 at the opening. Bishops have hooded acolytes. Companions appear only in Mortal, use pooled instances and leave the shadow pass on exit. A move returns exploration to General. Camera state stays local. Rebuild court.glb via tools/build_scene.py for the new escort templates, vertex occlusion, local UVs and heraldry. The GLB is 4.11 MB before transport compression.

The 30 unit tests and 14 Chrome tests passed, including pixel-identical return to General, overhead e4, reduced motion, camera reset on an online move and identical final captures at all speeds. Checked both Mortal views, close lanes, orbit and overhead screenshots. The camera steps between intersections and uses a static distant painting behind the 3D horizon. Fine character animation, close combat participation for guards, the foreground throne and dramatic check and mate sequences still need attention.

## Check and surrender

Match.checkingSquares derives every checking piece from the position, including double and discovered checks. In court.ts a move and the royal response share one interruptible timeline. The board reconciles before the king reacts. Blender now exports a waist joint on each king. In Epic the king lowers the standard and the Sovereign dissolves from the crown down. The foreground rank is temporarily screened in the close-up. The defeated god remains bowed on return to a low view. Draws use a reciprocal bow. Reload and reduced motion apply the settled pose directly.

Passed 34 unit tests and 15 Chrome tests. Staged both winning sides, a capture mate and a bishop check in Chrome. Verified pixel-identical final boards on skip and reload, plus reset to the opening. The optional horizon may arrive late or be absent on a slow connection. The king still performs the bow. Further work includes more varied combat, intervention on promotion, tactical aids, motion settings, and the throne foreground.

## Ascension

The court plays travel, optional promotion, then the royal response. The promotion model swap and audio share revealAt. Epic frames the new champion with the blessing Sovereign if the horizon has loaded. Classic and Blitz keep the board visible. The radiance shader also appears on bishop and queen encounters. En passant now intercepts the pawn on its own rank before the survivor advances.

Verified 42 unit tests and 16 Chrome tests including cancellation, interruption before and after the model change, and a pixel comparison on reload. Inspected both factions and a queen capture. Reran the promotion test after raising the inscription to clear the face. Next priorities include independent camera and effects controls, tactical aids, guard participation and the foreground throne. The models still need finer anatomy, materials and movement.

## Presentation controls

Settings replaces Sound in the footer. Browser preferences govern the camera during Epic scenes, transient flashes and particles, reduced motion and optional local turn-by-turn orientation. System reduced motion takes precedence. The app orients the board after settlement, including on skip, and restores the correct seat on reload. Online players still choose their own view. Audio failures leave presentation controls available.

Passed 43 unit tests and 18 Chrome tests. Inspected Settings and a steady Epic queen capture without magic. Verified orientation through a shared-screen opening, persistence through system motion changes, and separate preferences in the two-browser match. Next improvements include tactical readability, especially last-move indicators and board coordinates, and character detail in close views.

## Tactical readability

General shows projected coordinates and last-move inlays. Place labels after the camera renders to use its current matrix. Suppress them during moves and outside General. Settings can hide both. Gold and red rings distinguish moves and captures. Map uses original SVG emblems, instant moves and a single keyboard tab stop with arrow navigation. It shares Match, selection, promotion and networking with the 3D views. It also opens when 3D initialization fails. The initial JavaScript still includes Babylon.

Verified 43 unit and 21 Chrome tests. Inspected Map, General, reversed and diagonal views. Exercised arrow navigation from either seat, cross-view capture, reload, resize, a full match with the court model unavailable, and mate from Map against a 3D player. Next visual work includes character anatomy, foreground throne details and participating guards.

## The near Sovereign

The streamed horizon GLB now includes the near hand, two rings, cuff, sleeve and carved stonework. The extra mesh adds 667 kB before compression. tools/throne.py lofts the sections in Blender. The shader in src/world/throne.ts mirrors the camera-space model and articulates two fingers during accepted near-side orders at Classic or Epic speed. The court hides the foreground in close-ups. Throne picking prioritizes occupied tiles and legal destinations when the near rank overlaps the next.

Verified 43 unit tests and 22 Chrome tests. Inspected both sides and an order at 1152 × 720, 1920 × 1080 and a narrower 1024 × 768 layout. The gesture test isolates the fingers by blocking the optional formation worker and uses a controlled browser clock. The capture test now checks that two consecutive frames are stable before comparing final images. The hands still have stylized joints and mirrored resting poses. The next artistic gaps include the opposing Sovereign's drapery, lighting and skyline, and character anatomy on the board.

## Mountain courts

Both distant Sovereigns now have asymmetric hands on draped sleeves, sculpted faces, layered collars and illuminated sanctuaries. The mask and court use vertex alpha for the fabric mask. Keep the shader depth prepass for overlapping translucent folds. tools/review.mjs captures the two sides of General, Mortal and Throne in color and grayscale. The canvas signals horizon readiness after drawing with compiled materials. The GLB remains an optional download and is now 3,655,656 bytes before compression.

Rebuilt twice in Blender with identical checksums. Passed 44 unit tests including a Babylon import of the horizon, and 22 Chrome tests. The shared screenshot helper waits for identical consecutive frames before using a position as a reference. Checked promotion close-ups during modeling and reviewed the settled horizon from both sides. The figures retain angular details and the clouds are shader effects on the meshes. The biggest remaining visual gap in Mortal is the anatomy and animation of the soldiers and mounts.

## Cavalry

The shared court export is 4,310,084 bytes. Dawn rides a grey horse and Veil rides a bay. Each has four two-part legs, an articulated neck and tail, and a separate rider torso. The mantle follows the rider. The arm inherits the torso rotation. Keep the new GLB and scene loader together when deploying. The cavalry test checks clearance, folding, landing and restoration during a skip.

Reviewed the Epic Nxe5 shot and both opening ranks in grayscale. Adjusted the cloth around the hindquarters and corrected hoof depth at impact. The motion is procedural and some foot sliding remains during the last stride. Next focus on the soldiers on foot and the response of nearby attendants.

## Infantry

Both pawn models now have a mobile torso, a shield arm and two legs with independent boots. Court export size is 4,351,880 bytes. The solver uses distance along the move. Captures separate the approach from the closing steps and en passant changes direction after contact. See README for playback commands. The stance widens during a brace, so some sliding remains while turning. The other ranks still need distinct movement.

Passed type checks, lint, 46 unit tests, production build and 22 Chrome tests. Reviewed the opening board and Epic exd5 in Chrome. On a saturated RTX 3070 the new infantry profile recorded only 6 to 19 callbacks per second on Vite and 7 to 12 on the previous live build. Repeat without competing GPU load before drawing conclusions about the new rig. Investigate reducing rendering cost under load.

## Adaptive rendering

Stationary Throne frames reuse the board shadow map. Every dirty frame and all Mortal frames still update it. At 1280 by 720 the opening Throne scene went from 358 to 185 draw calls per stationary rendered frame across twelve samples. Reviewed paired screenshots. Keep the cache invalidation rule in sync with any new moving shadow casters.

MotionScale tracks consecutive active frames only. Escaping or completing a shot restores the full canvas before the final pose. The profile tool samples actual WebGL calls, buffer sizes and callback intervals. Verified type checks, lint, 49 unit tests, build and 23 Chrome tests including a controlled slowdown, skip and immediate mouse move. A saturated RTX 3070 still showed multi-hundred-millisecond stalls at 1200 by 675. Reducing pixels does not guarantee recovery under external GPU contention. Further work should include sustained idle-GPU measurements and more varied close combat.

## Bishop ward

Epic and Classic bishop captures use a rose window facing the incoming piece. Each of the 120 panes has a center encoded in vertex red and green and a deterministic spin seed in blue. One shader handles assembly, breakage and descent. Blitz uses the previous inscription. The horse leaves room for the ward and briefly recoils at impact. Keep the impact cue aligned with the beat in timing.ts.

Reviewed Nxf5 and Nxf4 from the README. Reduced the radius and adjusted the angle after seeing the window cover the bishop. Chrome scheduled both glass and clash at the same audio time and cancelled the pending glass cue on skip. Passed type checks, lint, 51 unit tests, build and 23 Chrome tests. The ward is shared across attackers. Other encounters still need more individual reactions, particularly the rook and royal guard.

## Sentinel

Rooks share the infantry joint hierarchy, with longer legs, a braced torso and a separate heraldic guard. The court GLB is 4,525,608 bytes. The stride count is capped on long files, so boots can slide over long distances. Rook impacts in Classic and Epic dislodge a pool of 40 instanced stone chips unless glass takes priority or flashes are disabled. The king and rook now cross with the rook on the opponent-facing side regardless of camera.

Reviewed Rxe5+ and O-O in Chrome using the README sequences. Updated an older direction assertion that put the rook behind White's king and preserved its separation requirement. Verified both sides, both castle directions, both seats, impact cleanup and subdued effects. Passed 56 unit tests, type checks, lint, production build and 23 Chrome tests. The king and supporting formations still need their own footwork.

## Honor guard

Epic directed captures now borrow soldiers from the Mortal pool. Ordinary foot formations have two companions and royal formations have four. Cavalry travels alone. The foreground clears for the close-up using estimated champion heights. Reset and normal playback both restore the position. Four royal guards kneel during the surrender tableau. Keep retinue.clear() at the transition into promotion and release the pool through dress() when reconciling the board.

The updated Blender export is 4,973,880 bytes. Rigs include a belt pivot, hips, knees and separate escort guards. The robes of kings, queens and bishops have new borders and the royal collars use faction emblems. Reviewed both surrenders, a crowded queen capture, rook combat and Mortal view. Passed type checks, lint, 58 unit tests including real GLB import and pooling, production build and 23 Chrome tests. The short formation steps are procedural. The soldiers can slide and some overlap remains possible on crowded squares. Follow the README replay lines when adjusting camera or guard spacing.

## Battlefield history

The 3D court reconstructs damage from accepted moves. Each event records the attacking role before promotion. No save or wire format change is required. Keep the capture square separate from the destination for en passant. One texture holds the latest motif per square and pooled shields come from the escort rigs. Marks are painted on the surface and have no effect on picking or rules.

The sun now covers a fixed 13-unit square. Automatic fitting caused different shadows after restoring a depleted army. Replayed the 33-ply Opera Game to checkmate and compared the General board before and after reload in Chrome. Both screenshots matched byte for byte. The room test compares the center of the board across two browser contexts after the guest reconnects.

Paint damage into the existing terrace albedo using the original grain as a clean backing. A separate translucent overlay introduced small differences at the edges of the last move during repeated captures. Four runs each of the capture and promotion tests passed with the shared stone texture. Failed frame comparisons write both images to the Playwright test output directory for inspection.

## Sunlight in Throne view

The Sovereign now sits farther to the right and is 19% larger in Throne. The moving break in the clouds and the reflection are procedural shaders on two meshes in src/world/sunbreak.ts. The light is an artistic approximation. The reflection follows the stone and pieces occlude it, but it does not sample the shadow map. The far mountains remain a painted backdrop. Keep the seated player's left aligned across the sky, the army shader, the terrace and the directional light when changing camera orientation.

Checked both seats at 1600 × 900 and Veil at 1024 × 768. The 1920 × 1080 RTX 3070 profile with --throne --steady measured two additional WebGL draws per frame. Both the previous deployment and local revision recorded 6.9 ms median and 7 ms p95 animation callback intervals across two captures. Run tools/review.mjs with the target URL for stills and check motion separately. Passed type checks, lint, 62 unit tests, production build and 25 Chrome tests including lighting restoration and reduced motion.

## River gorge

Five terraced settlements, two vaulted bridges and four spillways share the reserve mesh. The winding channel uses procedural reflections, shallow mist and stylized shadows. The geometry adds 79,047 vertices to the worker output and uses the existing ambient clock. The far sky and mountains remain painted. The river turns out of sight beyond the last crossing. Water motion is shaded on fixed surfaces.

Reviewed both seats and a 21:9 viewport. Extended the outer cliff foundations to remove a visible floating edge. The local RTX 3070 profile at 1080p measured 213 draws on settled Throne frames and 412 median during both captures, with a 7 ms p95 callback interval. Type checks, lint, 64 unit tests, production build and 25 Chrome tests passed. The new tests check channel continuity, deck crossings, triangle area and clearance from the board.

## Champion regalia

Rebuilt public/court.glb in Blender 4.5.17. The new export is 5,639,516 bytes. The 12 champion models have sculpted mask panels, enamel details, raised shoulder trim and role-specific mantle embroidery. Inspected the two ranks in grayscale, the Mortal camera and Epic pawn, cavalry and queen captures. The court measures each template once so foreground clearance accounts for the royal standard and plumes. The height is a rest-pose bound. Animated off-axis limbs can still overlap the camera in crowded positions.

The Throne-to-General comparison recorded one differing blue channel at one pixel on three runs. The test now permits a total absolute error of one across the whole RGBA crop and saves larger mismatches to the Playwright output directory. All five repeats passed. Capture and promotion comparisons remain byte-exact.

## Moving mantles

The Blender export now separates cloth and embroidery from the torso and adds rings along the pleats. A 12-link spring chain in src/direction/mantle.ts samples movement, turn and strike once per shot. The renderer shares resting meshes and reuses private buffers for moving actors. Castling moves both mantles. The system approximates fabric motion without collisions or idle wind.

Type checks, lint, 67 unit tests, production build and 25 Chrome tests passed. Inspected castling and the queen capture. In consecutive RTX 3070 Throne runs at 1080p, the previous release recorded 89 and 92 callbacks per second during two knight captures. The new preview recorded 78 and 83 with median intervals of 13.9 ms and p95 of 20.8 and 14 ms. Draw counts increased from 213 to 237 at rest and from 412 to 464 during captures. Consider batching the resting fabric if further detail pushes frame times up.

## Celestial masks

Veil now wears a silver-edged pleated covering with a moving star field framed by crescent horns. Dawn has a backlit eclipse inside the existing architectural halo and gold cheek inlays. Both effects share the existing horizon material and clock. The optional GLB grew from 3,655,656 to 3,938,992 bytes. The base court and first load are unchanged.

Reviewed both seats in Throne and Mortal. The first veil intersected the mantle. Moving the lower folds forward cleared the silver hem. Compared Chrome crops of each effect 1.9 seconds apart with normal and reduced motion. Only the normal captures changed. The importer test now checks triangle tags. On a busy desktop, use `npm.cmd run e2e -- --workers=3` to limit concurrent Chrome instances. Two match-log tests hit the five-second opening wait with eight workers.

## Online rematches

The room stores a round number and an optional rematch proposal. Older records default to round one. Cookies, socket tags, presence checks and command acknowledgments use the original room identity. Table.color maps that identity to the current playing side for commands and snapshots. Keep versions monotonic across rounds to reject delayed orders. The room retains only the current game and expires seven days after creation.

An offer leaves the verdict and open journal alone. Only an accepted rematch replaces the record and resets orientation. Unit tests cover withdrawn, declined and stale commands, two side swaps and restoration. The two-browser scenario in e2e/rooms.spec.ts checks reload during an offer, a declined challenge, log continuity, Map rotation and opening moves from both new seats.

## Online history reuse

Both clients still receive complete authoritative records. Match.tryAppend compares the starting position and every prior move including IDs and promotions. Only one new move in the same round can advance the current Match in place. It goes through normal legality and repetition checks. Initial load, divergence, missing moves, declarations and rematches use full restoration. The app tests the last rendered conclusion to avoid suppressing a newly applied checkmate.

On the same Windows machine with a local Worker, tools/long-room.mjs measured around 44 ms per late-game message before the change and around 1.8 ms after it, with p95 falling from 60–62 ms to 11–12 ms. One early baseline run stopped during development at Qb6. The complete baseline and optimized runs both verified all 126 plies from both seats after a guest reload. The initial restore and wire size still grow with game length. Restart local Wrangler after rebuilding if Windows drops its dist directory watcher.

## Play during court loading

The initial client now binds controls, restores local play or connects to a room before importing the Babylon court. The production entry chunk is about 42 KB gzip and the deferred court chunk about 644 KB gzip. The court still starts loading automatically. The loading panel offers immediate Map play. The camera controls stay disabled until shader preparation finishes. A late renderer picks up the current match, orientation and selection without switching away from Map.

In e2e/startup.spec.ts, one test holds the court JavaScript while moving and flipping the board, then completes a selected move in 3D. A second keeps the renderer blocked for both guests while they join and trade moves. Screenshot comparisons now wait for a visible canvas because room connection alone no longer implies a rendered board. One alternating-camera screenshot comparison failed under parallel load, then passed four isolated repeats with the original byte equality check.

The alternating-camera mismatch repeated under parallel load. The captured 620 × 480 images differed only at (455, 22), where blue changed from 188 to 187. Both lighting checks now use compareLighting with a maximum total absolute channel error of one over the full crop. Larger differences save both images. The startup test completes the pending e7 selection with a 3D click on e5.

## Reserve reactions

src/direction/reserves.ts samples the accepted capture and verdict timelines. The four values in the response uniform are progress, victorious faction (+1 Dawn, −1 Veil, 0 draw), file in world coordinates and whether to hold the pose. The court forwards the latest values if the horizon finishes loading late. Replay derives the final pose from the result without saving animation state.

The formation worker packs deck height into negative color alpha for each standard and pole. For soldiers, U equals −0.1 minus height above the deck. Static roads remain at −1. The vertex shader bends distant bodies from the knee and turns flags around their bases in the existing host draw. This is a distance approximation. Review front-rank clearance and banner edges when changing road spacing. Directed Epic close-ups can put the reserves out of frame. Use steady camera for inspection.

Verified type checks, lint, 73 unit tests, production build and 29 Chrome tests. Reviewed both sides of a draw. With an RTX 3070 at 1080p in steady Throne view, idle draws stayed at 237 and both knight captures measured 464 median draws. Browser callbacks averaged 78 and 80 per second, with p95 intervals of 20.8 and 14 ms.

## Queen laments

The audio worker builds two 2.32-second choral phrases after the existing sound bank. Six detuned voices read a vowel wavetable at each pitch. The music bus carries the chant alongside the two synchronized stems. A separate gain lowers the stems at impact and brings them back without restarting either loop. Rook captures get a shorter dip without voices. Skip and subsequent orders cancel the scheduled change and fade a sounding phrase.

Compared Chrome mixer recordings before and after the change. The first phrases were hard to distinguish under the clash. The revised versions double the melody at the octave and shorten the call. The default Veil sequence measured −1.2 dBFS peak in the recorded mix. The browser test checks cancellation before contact. A separate Epic skip 2.65 seconds into Dawn's capture showed chant gain zero and stem gain above 0.999 after 680 ms. These are synthesized voices. No extra audio downloads are required.

## Resignation outcomes

The journal, replay and room now use the same material check for resignation. A bare king cannot win. A lone knight cannot win against just queens and a king. Bishops confined to one square color need a pawn, knight or opposite-color bishop somewhere on the board to make mate possible. The test accounts for assisted mates but cannot detect every dead position caused by locked pieces or forced lines.

Verified with 81 unit tests and 31 browser tests. The match log test plays 62 plies including a rook underpromotion, checks the draw preview and reloads the final position. Refresh both browsers after deploying a rules change because clients reconstruct results from recorded moves and declarations.

## Renderer delivery

During the rollout of #34 a browser still running the previous client requested two shader modules that failed to load. After propagation, both seats passed the 62-ply live draw and all six room tests passed. The new build brings WebGL shaders in with Babylon and removes unused glTF extensions. A tab that already loaded this engine can now compile its WebGL shaders without further script requests. This does not retain old entry files or migrate clients across rules changes.

With fresh Chrome contexts, intercepted local assets and reduced motion at 1152 × 720, General through Throne requested 7 distinct JavaScript files versus 44 previously. Summing gzip sizes of those files gave 650,132 versus 778,555 bytes. This excludes art and audio. Throne screenshots differed by at most one level in any channel. The engine alone is 600 KB gzipped and still triggers Vite's chunk warning. Type checks, lint, 83 unit tests, a production build and 31 Chrome tests passed, including playing on Map with the engine held back.

## Selection latency

Chrome on the development machine spent 51–56 ms constructing AudioContext on the first pointer press. The mixer now opens after the first canvas click has had a frame to paint, remembers its choice cue and unlocks immediately on a second order. Other controls and keyboard interactions retain synchronous unlock. A selection redraws the rings without invalidating shadows. Picking reuses settled transforms and forces fresh ones if an order has just settled.

On a fresh 1080p Chrome run the first General click reached the next browser paint in 104 ms before and 24 ms after. Three additional cold launches measured 32 ms each after the change. In the comparison both views gave 32 ms p95 for 40 subsequent selections. Median time from click through handler fell from 3.5 to 1.2 ms in General and 2.3 to 0.6 ms in Throne. See the README for measurement limits. Reviewed both selected positions with reduced motion. Type checks, lint, 83 unit tests, production build and 32 browser tests passed.

## Orders on the stone

The new ground shader uses an outlined rim, a diamond and four corner wedges to distinguish selection, movement and captures. The initial small seal was hidden behind the pawn after e4 d5 in Throne view. The low camera now expands quiet moves into broken arcs at the sides. The selection profiler recognizes the WebGL program by its orderKind uniform.

Inspected the position in color and grayscale from both seats and checked the low angle. The browser test compares both edges of e5 against unmarked stone and orders the advance through the foreground pawn. The asset test checks all eight promotions to two squares, clearing and reuse. Type checks, lint, 84 unit tests, production build and 33 Chrome tests passed. The revised profiler reported 32 ms p95 click to paint for both views on this desktop.

## Graphics recovery

The application detaches the court when Babylon reports a lost context. It opens Map with the current game and selection, cancels the interrupted presentation and continues taking orders. When the engine finishes rebuilding resources, the renderer takes a fresh snapshot and reenables the camera controls. The player stays on Map to avoid changing the target of a pending click.

Verified with Chrome's WEBGL_lose_context extension. Local Throne selection survived an outage, a move on Map and a return to 3D for the reply. Two browser seats played through two captures during host loss, compared the restored center with the other seat and finished a knight move selected during the outage. Two successive restorations on an idle Throne changed each screenshot channel by at most one level. Type checks, lint, 84 unit tests, production build and 35 browser tests passed. The browser controls whether a lost device can return. A permanent loss leaves Map available.

## Rolling releases

Two Chrome checks failed shortly after #38 deployed, then passed on repeat. A request for the prior entry file returned 403. The failures did not record network traces, so the exact cause is uncertain. To cover that scenario, npm run deploy now includes the last successful client's hashed scripts and styles from this checkout. The first cache was seeded from the verified #38 output. This covers one prior deployment and does not retain old HTML, unversioned art or backend behavior. Always deploy from a fresh build through the package script.

The page also offers Retry on entry module failure. The startup test blocks the initial script on a guest invitation and verifies redemption on retry. The release test simulates failed uploads and retirement of stale files. Verified 85 unit tests, type checks, lint, build and 36 browser tests.

## Royal arcade

In Throne, four arched bays follow the terrace piers in tools/build_scene.py. The additional geometry is generated by src/world/bridge.ts when the horizon loads. Masonry, metal, pinned pennants and curved waterfalls share a single non-pickable indexed mesh. The shader uses the same clock as the sunbreak, with zero time for reduced motion. A square root of fall distance drives the downward texture motion. The water and spray are procedural approximations. The bridge turns with the seated player and hides during directed close-ups.

Inspected both seats at 1600 × 900 and 1024 × 768. Reduced-motion screenshot comparison permits a single level of channel rounding, observed in two variants across 70 samples. Verified type checks, lint, 87 unit tests, production build and 37 Chrome tests. After refining spray at the bottom of the falls, repeated the build and the nine horizon, Throne and preference tests. At 1080p on the RTX 3070, the steady Throne profile settled at 238 idle draws. Two Epic knight captures each measured 465 median draws and 60 animation callbacks per second with a p95 interval of 16.8 ms.

## Reduced motion between turns

The first live arcade check exposed a timing issue. Switching on system reduced motion could freeze the water and flags mid-animation until a board flip, with the Settings checkbox still editable. The renderer and controls now read a shared snapshot of the media preference. Throne draws one final resting frame that resets the formations, bridge and both courts, including the hidden figure.

The new Chrome test compares both horizons to a still launch after a motion cycle. Both motion tests passed three consecutive times each. Type checks, lint, 87 unit tests, production build and all 38 Chrome tests passed.

## Release verification and restart profiling

The deployed client index-XTsTJtU_.js passed the two motion checks, a local match through mate and restart, one-use online invitation through mate, and reconnect with battlefield damage. A separate live 126-ply match restored the guest at ply 80, ended in Veil checkmate and reproduced the exact move list on both seats. Synchronous message processing over the final 26 plies had medians of 1.1 ms and p95 of 7.5 and 7.7 ms, excluding network time and rendering. A clean git archive of efdffd8 with Node 24.24.0 passed npm ci, type checks, lint, 87 unit tests, build and 38 Chrome tests. The large lazy Babylon chunk still triggers Vite’s size warning.

Ran tools/restarts.mjs twice on the production preview at 1920 × 1080, Chrome 159 headless, RTX 3070 ANGLE D3D11, WebGL 2. Over 32 Throne resets with capture pairs, JS heap after collection went from 28,523 to 28,444 KiB and backing storage stayed at 26,820 KiB. The direct input run held at 516 nodes. Browser editing added one node per move, also reproduced in an isolated input without the game. Both runs held at 1,689 buffers, five textures, 21 programs, 458 vertex arrays and one framebuffer in the sampled allocation balances. This covers repeated Instant games on one desktop, not driver memory or all devices.

For subsequent work, start from README.md and run the two profiles after changing mesh lifetime or scene disposal. Preserve the Map fallback and test against the public origin after deployment. WebGPU and additional devices remain unverified.
