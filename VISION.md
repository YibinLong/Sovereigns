# Sovereigns

**Working title · Creative brief · 12 December 2026**

Build a desktop-first browser game for two friends. Play standard chess on the same computer, then eventually across the world through a shared link. Make the player feel the composure of a great general and the unsettling power of a god. A personal game we love playing is the first measure of success. A polished public game is a possible next step.

Read [ARCHITECTURE.md](ARCHITECTURE.md) for the implementation, machine inventory and milestones. This brief records the direction agreed in conversation. Names, lore details, timings and specific scenes are working ideas. The first concept painting appears below. See [README.md](README.md) for the playable game.

## The view from the throne

Your hands rest on the arms of a stone throne. A river catches the last sunlight far below. Across the valley, two armies wait on an ancient field of alternating limestone and slate. The formation nearest you parts around a mounted commander. A banner snaps in the wind.

You look up. What appeared to be a mountain crowned by a city has turned its head. A band of cloud passes in front of its eyes. Across eight ranks of soldiers and an impossible distance, your opponent is looking back at you.

You lift two fingers. The cavalry advances.

That moment of recognition is the heart of the game. The player should be able to study a position in silence, feel the weight of a single order and then see its consequences at the scale of an individual soldier.

## Art direction

**Stylized realism in the tradition of the Romantic sublime.** Beauty, awe, terror and human insignificance should coexist. The tone is majestic and wondrous, dark and brutal, elegant and mysterious. Aim for the authority of Caesar or Napoleon surveying a field. Use historical command paintings to study posture, hierarchy, formations and the distribution of attention.

| Reference | What to carry into an original world |
| --- | --- |
| John Martin, *Belshazzar’s Feast* and *The Destruction of Sodom and Gomorrah* | Vast architecture, tiny crowds, immense depth and a single overwhelming source of light. A civilization looks vulnerable even at the height of its power. |
| J. M. W. Turner | Luminous atmosphere, weather that shapes the composition, distant forms dissolving into light. Keep the playable ranks crisp. |
| The Archmother and Hidden King in *Deadlock*, cosmic horror | The immediate presence of an ancient intelligence. Design original silhouettes, regalia, anatomy and gestures. Let the viewer gradually discover what is strange. |
| *The Lord of the Rings* and historical battle scenes | Cavalry with momentum, armor with weight, courage amid terror. Ground fantastic encounters in physical action. Keep exaggerated anime flourishes rare. |
| Classic animated chess and the idea of enchanted living pieces | The pleasure of seeing a familiar move become a little story. Build original characters, choreography, environments and interface. |

Give mortals heroic proportions and recognizable silhouettes. Give exceptional champions mythological scale. Reserve the truly impossible for the Sovereigns. Use small human figures, windows, stairs, birds and cloud layers to make size legible. Rich materials, restrained color and composed lighting should hold up even in a still image.

## Who is playing

Each player **is a Sovereign**. The king is the mortal ruler through whom the Sovereign exercises power. The difference must be obvious in the camera, scale and story. Checkmate ends the Sovereign’s dominion over the field. The mortal king is never captured.

The Sovereigns look humanoid at first. Perhaps a veil contains a moving night sky, a hand casts a shadow a heartbeat too early, or a crown continues through a bank of cloud in a shape that makes no spatial sense. Choose one or two such details per figure. Preserve beauty and ambiguity. Stillness makes an eventual movement enormous.

Ordinary orders need only a glance or a measured gesture after a move is committed. Keep private deliberation invisible to the opponent. Save direct intervention for rare events. At promotion, a finger might part the clouds and illuminate one exhausted soldier. A Sovereign rising at checkmate could change the entire skyline. The gods confer no gameplay powers.

### A working mythology

Each game is an ancient ritual. Every civilization has its own account of why the ritual exists and what losing costs. Reveal it through monuments, banners, rituals, ruins and music. Leave room for contradictory legends. No exposition is needed to start playing.

Two possible founding civilizations follow. Both should inspire loyalty and unease. Neither side has a mechanical advantage.

| | Dawn | Veil |
| --- | --- | --- |
| Belief | Order can make civilization eternal | Everything eventually returns to silence |
| Sovereign | An ivory figure with an eclipse crown and an architectural halo | A veiled presence with a blackened silver crown and lights behind the fabric |
| Civilization | Roman legions, Byzantine domes, colonnades and aqueducts | Gothic monasteries, basalt citadels, immense tombs and pointed spires |
| Palette | Weathered ivory, antique gold, imperial blue | Blackened steel, aged silver, oxblood, faint violet |

## One battlefield at three scales

The field is a legible 8 × 8 chessboard, a life-sized battlefield and the center of a far larger war. Each occupied square has one dominant champion. Small retinues give the impression of formations. Reserve armies beyond the edges imply thousands more. Keep supporting figures subordinate and simplify them as the camera pulls away.

| View | Experience |
| --- | --- |
| Divine | Look from the throne, hands at the edge of the frame, toward the opposing god. Convey presence on an ordinary monitor. |
| General / tactical | The everyday play view. Orbit from behind the army to a near-overhead angle. All squares, sides and piece types remain readable. Offer a quick return to a stable board. |
| Mortal | Descend among the soldiers and look back at your own Sovereign. Use for exploration and optional directed shots, with a quick return to play. |

Smooth travel between scales is a longer-term ambition. Prioritize the tactical camera and one extraordinary wide shot. A headset is optional future exploration.

### The champions

| Piece | First medieval interpretation | Movement and recognition |
| --- | --- | --- |
| Pawn | Veteran infantry captain and shield line | Compact shield silhouette, disciplined steps |
| Knight | Noble lancer and cavalry | Horse profile, acceleration and a sweeping turn |
| Bishop | High hierophant and acolytes | Tall ceremonial headdress, staff, measured ritual |
| Rook | Armored sentinel with heavy infantry | Broad, crenellated shoulders, immense weight |
| Queen | Warrior sorceress and royal guard | Distinctive high crown, sweeping mantle, controlled force |
| King | Mortal emperor and honor guard | Singular royal standard, deliberate protective formation |

Test silhouettes at actual play size, from either side and in grayscale. Preserve square boundaries and clear destinations under all lighting. Offer coordinates, move indicators and a simplified view. Engraved lines, subdued metals and restrained typography should leave the position easy to read.

## The rhythm of play

Chess determines every outcome. No health, randomness, faction bonuses or timing challenges. Make selection tactile and immediate. Every spectacle can be skipped. A player who has seen the same capture ten times should still enjoy the eleventh.

| Presentation preset | Ordinary move | Capture |
| --- | --- | --- |
| Epic | 1–2 s | 3–6 s |
| Classic | 0.5–1 s | 1.5–3 s |
| Blitz | 0.15–0.3 s | 0.3–0.6 s |
| Instant | Immediate | Immediate |

These are design targets independent of chess clocks. Blitz gets its own brief anticipation, decisive impact and clean silhouette. Each online player chooses independently. Support reduced motion, fixed camera and disabling shake or flashes.

**Example encounter.** A knight lowers a lance. The bishop plants a staff. Inscriptions rise like a wall of light. The horse braces at impact, the wall breaks and fragments of light drift down as the cavalry reforms. In Blitz, one glint, a sharp collision and a settling hoof convey the same outcome.

Give a pawn taking a queen extraordinary courage. Let a rook breaking a shield wall feel tragic. Convey brutality through weight, sound, resistance and aftermath. Vary encounters through shared motions, reactions and camera beats before attempting bespoke choreography for every pairing.

- **Castling** brings king and rook into a single protective formation.
- **En passant** is a swift interception. Show clearly which pawn disappears.
- **Promotion** honors the soldier and visibly reflects the player’s chosen piece.
- **Check** draws the king’s attention toward the threat and changes the music.
- **Checkmate** brings stillness, surrender and a rare response from the gods. A draw ends in mutual acknowledgment.

## The field remembers

Start with weathered but intact stone. Hooves mark wet ground, shields lie abandoned, magic leaves inscriptions scorched into slate and a sentinel fractures marble. The sparse endgame should reveal the history of a battle. Keep scars beneath the pieces, clear obstructive debris and preserve empty squares as unmistakably empty.

Wind, shifting clouds, distant reserves and idle soldiers keep a quiet board alive. Let the score breathe. Begin with bells, wind and low strings. Add sacred choir, brass and restrained military percussion as tension rises. Leave space for silence after a major loss. A god moving might sound like a mountain settling under a choir. Let each civilization have a musical motif.

## First concept painting — The Valley of Kings

![The Valley of Kings, seen from the throne of Dawn](art/concepts/valley-of-kings.png)

First concept, generated with OpenAI image generation on 12 December 2026. Preserve the contrast between the sunlit cavalry and the shadowed face above the city. The painting has extra columns. Build the playable grid as exactly eight files and eight ranks.

**Original brief.** Wide landscape from the near throne. Stone hands frame the lower corners. The ranks lead the eye across a plateau above a river gorge. A break in a storm throws gold across pale stone and a thin line of cavalry. The distant god is half lost in cloud, with temples at its feet. Keep the central board clear of excessive glow. No interface, titles or lettering.

Judge it at thumbnail size. Can we see a playable field, two opposed armies and the unnerving intelligence across the valley? At full size, do tiny mortal details reward looking closer? Treat the painting as a lighting and composition reference. Verify exact chess geometry separately in 3D.

## What comes later

Start with one high medieval fantasy world. Possible later settings include a ceremonial hall inspired by Martin, a city under volcanic ash, a drowned cathedral and a plateau above the clouds. Steampunk, dieselpunk and cyberpunk civilizations can eventually interpret the same ritual. Keep recognizable roles across all themes.

The first success is two friends finishing a match and wanting another. Accounts, spectators, rankings, commercial branding, multiple eras and a comprehensive mythology can wait.
