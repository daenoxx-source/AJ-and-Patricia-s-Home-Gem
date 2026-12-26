# AJ & Patricia — Cozy Beach House Sim

A lightweight, mobile-friendly 2-player 2D isometric pixel-art social simulation web game built with **Vite + React + TypeScript + Tailwind CSS + Phaser 3 + Supabase + PeerJS**.

## Features
- **Header Wall Clock & Greeting**: Live analog/digital wall clock + Sydney & Dumaguete clocks + `"Welcome to our Cozy Home — AJ & Patricia, together always."`
- **Sunset Beach Lobby & Face Pixelator**: Avatar customizer, photo upload with pixelation, Supabase Storage upload, and 2-player room cap.
- **5 Interactive Rooms**: Living Room (dynamic sun/moon beach window, couch, TV, clocks), Kitchen, Bedroom, Library (classic book quotes from Narnia, Dostoevsky, Tolstoy, Nietzsche), and Theater Room (PeerJS voice call & screen sharing).
- **Sims-Style Movement & Lucy the Cat**: A* tap/click pathfinding, action menus (sit, lie down, sleep, watch, read, climb), seating poses that follow furniture orientation, movable furniture synced to Supabase, and petting Lucy with purr audio & heart bursts.
- **Action Menus**: Each menu shows all currently available actions in one scrollable list.
- **Avatar Views**: Default AJ and Patricia have eight-view standing and seated artwork, plus front- and back-facing walking frames used for walking and running. Seats use their existing rendered furniture direction; side movement, customized avatars, and other action animations keep their existing artwork.
- **Deck**: Click the swing to sit; two players sitting there share a hand-holding pose. Click the telescope or choose “Look through telescope” to zoom into Orion, Scorpius, Libra, Cygnus, and three additional star fields through the eyepiece. Use Back and Next to pan in a loop between views, and close the view to step away. Rotating or flipping the telescope changes its view and preferred eyepiece side.
- **Bathing**: Bath and shower actions temporarily use a covered bathing appearance; the avatar's saved outfit returns when the action ends.
- **Personality and Mood (in progress)**: Choose a playful, calm, affectionate, or curious personality in the lobby and optionally disable independent idle activities. In the house, each player can choose a mood or return to automatic moods; a manually selected mood lasts until changed for the current session. After a minute without input, available avatars may gesture or briefly sit, with their own mood and the closest nearby player's mood influencing their reaction. Player input interrupts automatic sitting. Moods are shown beside names and included in existing multiplayer state messages. These are initial behaviors, not yet a full relationship-aware simulation; multiplayer and reconnect behavior still require live verification.
- **Reading**: Read a book sends the avatar to the nearest available, reachable couch and opens the library reader. The currently available book is *White Nights and Other Stories*.
- **Shared Table Minigames**: Avatars sit before the games open. Tic-Tac-Toe, Checkers, Snakes & Ladders, Chess, Memory, Four in a Row, and Take Stones sync across players, with waiting players rotating into the next round. Checkers, chess, and the two new games offer Lucy Bot when playing alone. Chess and checkers use simplified existing rules (chess does not enforce check, castling, or en passant; checkers does not require captures or chain jumps). `Code-2P` limits games and calls to AJ and Patricia by displayed name; other rooms are open and prioritize them when present.
- **Room & Home Codes**: Each visit starts with a fresh guest home code. Furniture and other progress are saved per home code; an unused code starts with a fresh house. To see and interact with each other live, players need both the same room code and the same home code. Avatar and personality edits stay on their own devices when loading a home. Cross-device progress requires a configured, accessible Supabase `player_progress` table with a unique `code` and read, insert, and update permissions. If the cloud is unavailable, an existing local save can still load; the app retries synchronization when online and periodically while the home is open. If saves conflict, the most recently saved snapshot wins (using device clocks); simultaneous offline edits are not merged. Codes organize homes but are not an authentication or access-control mechanism.

## Render Static Site Settings
- **Build Command**: `npm install && npm run build`
- **Publish Directory**: `dist`
- **Environment Variables**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

The lobby loads without the game engine; Phaser is downloaded when entering the house. Phaser's standalone chunk still exceeds Vite's 500 kB warning threshold.
