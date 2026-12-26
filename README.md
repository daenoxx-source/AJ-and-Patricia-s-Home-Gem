# AJ & Patricia — Cozy Beach House Sim

A lightweight, mobile-friendly 2-player 2D isometric pixel-art social simulation web game built with **Vite + React + TypeScript + Tailwind CSS + Phaser 3 + Supabase + PeerJS**.

## Features
- **Header Wall Clock & Greeting**: Live analog/digital wall clock + Sydney & Dumaguete clocks + `"Welcome to our Cozy Home — AJ & Patricia, together always."`
- **Sunset Beach Lobby & Face Pixelator**: Avatar customizer, photo upload with pixelation, Supabase Storage upload, and 2-player room cap.
- **5 Interactive Rooms**: Living Room (dynamic sun/moon beach window, couch, TV, clocks), Kitchen, Bedroom, Library (classic book quotes from Narnia, Dostoevsky, Tolstoy, Nietzsche), and Theater Room (PeerJS voice call & screen sharing).
- **Sims-Style Movement & Lucy the Cat**: A* tap/click pathfinding, action menus (sit, lie down, sleep, watch, read, climb), movable furniture synced to Supabase, and petting Lucy with purr audio & heart bursts.
- **Shared Table Minigames**: Tic-Tac-Toe, Checkers, Snakes & Ladders, Chess, and Memory sync across players, with waiting players rotating into the next round. `Code-2P` limits games and calls to AJ and Patricia by displayed name; other rooms are open and prioritize them when present.
- **Private Room & Progress Codes**: Private room codes are entered manually; each visit starts with a fresh guest progress code. People using the same progress code share the latest saved house snapshot, while their avatars stay on their own devices. Cross-device progress requires Supabase.

## Render Static Site Settings
- **Build Command**: `npm install && npm run build`
- **Publish Directory**: `dist`
- **Environment Variables**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
