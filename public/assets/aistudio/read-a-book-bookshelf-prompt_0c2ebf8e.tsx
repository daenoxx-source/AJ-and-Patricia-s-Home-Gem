/**
 * Read a Book interaction and bookshelf UI implementation prompt.
 *
 * This file contains the complete implementation prompt as a string.
 * It is not a React component; import READ_A_BOOK_PROMPT wherever needed.
 */

export const READ_A_BOOK_PROMPT = String.raw`# Update: Read a Book Action and Bookshelf Interaction

## 1. Interaction Requirements

Update the existing **Read a Book** action with the following conditions:

- The action can only be triggered when the player is near an existing bookshelf or is inside the library.
- Do not allow the player to trigger the action when outside these designated areas.
- When the player triggers the action, display a bookshelf selection window on the **LEFT side of the game screen**.
- The window should display the complete collection of books stored in the corresponding bookshelf.
- Allow the player to browse and select an available book.
- Only use books that actually exist in the player's collection. Do not generate fictional books or placeholder titles.

## 2. Bookshelf Window Design

Create a cozy, front-facing wooden bookshelf with:

- Three main shelves.
- A bottom storage section.
- Warm wooden textures and detailed pixel-art decorations.
- A balanced arrangement inspired by Stardew Valley's cozy interior aesthetic.

### TOP SHELF
[Hanging Plant] [Books] [Cat Figurine] [Books] [Beach Photo] [Vase]

### MIDDLE SHELF
[Lantern] [Books] [Horizontal Books] [Books] [Potted Plant]

### BOTTOM SHELF
[Books] [Books] [Flower Pot] [Sleeping Cat + Cushion] [Books]

### BOTTOM STORAGE
[Woven Basket] [Wooden Drawer] [Wooden Drawer] [Wooden Drawer] [Paw-Print Crate] [Trailing Plant]

**Important:** Adjust the number of books, spacing, and arrangement according to the actual book collection. Do not force fixed book counts or leave unnecessary empty spaces.

## 3. Book Organization Rules

1. Use only the existing book collection. Do not generate fictional books or replace actual books.
2. Organize books by genre, keeping similar subjects together.
3. Preserve original book covers, spine colors, and physical appearance.
4. Arrange books upright, with occasional horizontal stacks for visual variety.
5. Vary book heights and thicknesses naturally.
6. Leave small gaps for decorations without making the shelves look empty.
7. Ensure decorations do not obscure the books.
8. Maintain a warm, cozy, detailed pixel-art aesthetic.
9. Keep all decorations within their designated shelf sections.
10. Make the bookshelf look like a realistic, well-organized personal library rather than a commercial bookstore.
11. Do not display fictional book titles, invented covers, or genre labels on the bookshelf.

## 4. Bookshelf and Reading Window Positioning

There are two separate interfaces, and their existing functionality must be preserved.

### Bookshelf Selection Window

- Display the bookshelf selection window on the **LEFT side** of the game screen.
- Show the actual books stored in the corresponding bookshelf.
- Allow players to browse and select books.
- Keep the interface compact and consistent with the existing HUD.
- Ensure the bookshelf and its decorations are clearly visible.

### Existing Reading Window

- Retain the existing reading window exactly as it currently works.
- If it is already positioned on the right side, keep it there.
- Do not redesign, relocate, or replace the existing reading window.
- Preserve its current dimensions, appearance, animations, and functionality.

### Book Selection Flow

When a player selects a book:

1. Automatically close the left-side bookshelf selection window.
2. Remember which book the player selected.
3. Trigger the existing reading action.
4. Display the existing reading window in its original position.
5. Use the selected book's actual cover and visual appearance during the reading experience, whenever supported by the existing assets.

**Important:** The bookshelf selection window and reading window must never be treated as the same interface. Only introduce or update the left-side bookshelf selection window. Keep the existing reading interface unchanged.

## 5. Reading Experience

Once a book is selected:

- Close the bookshelf window automatically.
- Trigger the existing character reading animation.
- Maintain the established cozy pixel-art design throughout the reading experience.
- Ensure character positioning and animation remain consistent with the existing game style.
- Keep the selected book visually recognizable during the reading experience.
- Do not replace its appearance with a generic book sprite if its actual cover or corresponding sprite is available.

## 6. Visual and Technical Requirements

- Maintain the warm, cozy, Stardew Valley-inspired pixel-art aesthetic.
- Keep the bookshelf selection window on the left.
- Retain the existing reading window's original position and design.
- Make the bookshelf interface responsive to different screen sizes.
- Preserve existing player animations, movement, and interaction systems.
- Avoid unnecessary new assets or excessive storage usage.
- Ensure the bookshelf interface does not obstruct important gameplay elements.
- Maintain visual consistency with the existing game HUD and UI components.

## 7. Implementation Instructions

Before implementing, inspect the existing:

- Read a Book action and interaction logic.
- Bookshelf objects and their interaction detection.
- Library area and location detection.
- Existing book collection and book data structure.
- Reading window and its current positioning.
- Character reading animations.
- Existing HUD and UI components.
- Available bookshelf, book, furniture, and decoration sprites.

Reuse existing systems, components, and assets wherever possible.

Do not unnecessarily duplicate functionality, replace working mechanics, or redesign existing interfaces that are not part of this update.

If additional sprites or animations are required:

- Generate or update only the necessary assets.
- Maintain the existing game's sprite dimensions and visual consistency.
- Ensure new sprites match the avatar's proportions and the game's pixel-art style.
- Optimize assets to minimize storage consumption, especially when using free-tier services.

## 8. Final Expected Behavior

The intended interaction should work as follows:

1. The player approaches a bookshelf or enters the library.
2. The player triggers the Read a Book action.
3. A bookshelf selection window appears on the LEFT side of the screen.
4. The player browses the actual books available in that bookshelf.
5. The player selects a book.
6. The bookshelf selection window automatically closes.
7. The existing reading action and animation begin.
8. The existing reading window appears in its original position and retains its original design.
9. The selected book remains visually recognizable during the reading experience.

**Final Goal:** Create an immersive personal-library experience where players can browse their actual book collection through a beautifully designed, cozy pixel-art bookshelf interface without changing or disrupting the existing reading window, reading mechanics, or overall game experience.
`;
