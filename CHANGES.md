# Cozy Home update: development report

## Implemented
- Characters walk to furniture, face the right way, then use it. Arrows or "Get up" cancel. Two-seat sofas and the bed take one player per side.
- The living room and theater sofas are drawn from behind, so sitters face the screen. New seated-from-behind and seated-sideways sprites.
- Action panel: Here / Emotes / Us / Move / Map, plus a small bubble for things within reach.
- Couple actions: hug, hold hands, kiss, dance together, cuddle. The partner joins automatically; either one can cancel by moving.
- Lucy: one player's game drives her, so both see the same cat. Petting walks to her and faces her.
- "Join call" prompt; nobody's microphone turns on until they choose to join.
- Calls: mute, camera, screen share, end call, honest connection status. Tracks are swapped without redialling.
- Theater screen: shared screens zoom in for both, with minimize, reopen and stop.

## Reused
Phaser scene, house layout, furniture art, A* pathfinding, Supabase realtime channel, PeerJS, theater screen and cinema view.

## Dependencies and backend
No new dependencies. No database changes. New temporary messages on the existing channel: `lucy`, `media`, and `face`/`spot` in `state`.
Both players need the new version (refresh both).

## Behaviour changes
- Eat now uses a dining chair (not the fridge).
- Camera is now its own call button and no longer shows on the theater screen.

## Browser limitations
- Phone and tablet browsers cannot share their screen; the game says so.
- Some browsers only share sound when sharing a tab.

## Not done
- No video-file playback: the project did not contain any, so there was none to restore. The screen shows shared screens.

## Testing
Run in headless Chromium with two tabs, using **stand-ins for Phaser, Supabase, PeerJS and the icon library** (they were not installable).
The app's own code was real, and WebRTC was real between the two tabs, with fake microphone/camera and a simulated screen capture.

Passed: furniture actions and facing, both players seeing them, seat conflicts, couple actions, Lucy sync and feeding, partner disconnect,
call join/hang up/rejoin/refresh, camera, screen share start/stop/denied, phone portrait and landscape layouts.

**Not tested:** `npm run build`, the real Phaser/PeerJS/Supabase libraries, real phones, a real screen picker, two separate networks.
A strict type check with placeholder library types showed only missing-type errors, the same kind the original code shows there.

## Note
The `.ts`/`.tsx` files in the top folder are old copies that the app does not use (it runs from `src/`). They were left alone.
