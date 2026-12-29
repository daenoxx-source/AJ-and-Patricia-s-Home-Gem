/**
 * Game development prompt
 *
 * This file stores the complete implementation brief as a string so it can be
 * imported or displayed by a development tool.
 */

export const gameImprovementPrompt = String.raw`# GAME DEVELOPMENT AND FEATURE INTEGRATION PROMPT

I need you to improve and expand the existing game by implementing the following features. Follow the existing game architecture, visual style, interaction logic, and design language. Do not unnecessarily rebuild existing systems or remove working features.

IMPORTANT: Before making changes, inspect the existing codebase, components, player interaction systems, sprite sheets, animation controllers, furniture interactions, and UI structure. Understand how everything currently works before modifying anything.

All new features must integrate seamlessly with the existing game.

---

# 1. QUESTION OF THE DAY: AUTOMATICALLY CLOSE ANSWERING WHEN BOTH PLAYERS HAVE RESPONDED

Modify the existing Question of the Day feature.

### Current issue

The game currently has three player slots because I need an additional device to access the game while screen sharing. However, the actual game experience is intended for only two active players: AJ and Patricia.

### Required behavior

1. Keep the existing three-player architecture. Do not remove the third player slot because it serves a technical purpose for screen sharing.
2. The Question of the Day should only require two actual player responses.
3. Once both AJ and Patricia have submitted their answers:
   - Automatically remove or hide the "Write Your Answer" option.
   - Disable any further answer submissions for that day's question.
   - Automatically display and pin both submitted answers.
   - Keep both answers visible as the permanent answers for that day.
4. Do not allow the third device or screen-sharing session to trigger an additional answer.
5. Both answers should remain accessible even after players leave and rejoin the room.
6. The answers should be synchronized between both players' devices.

### UI behavior

Before both players answer:
- Display the existing Question of the Day.
- Show the "Write Your Answer" option.

After both players answer:
- Remove the "Write Your Answer" option entirely.
- Display both players' answers.
- Keep the question and answers pinned for the day.

The transition should happen automatically without requiring a refresh or manual confirmation.

---

# 2. REDESIGN THE "I'M HERE" BUTTON

Modify the existing "I'm Here" button and its action list.

### Required changes

The "I'm Here" button should contain the actions starting from **Wave through Dance**, inclusive, following the existing action list and its current order.

Do not interpret this as keeping only Wave and Dance. Keep every existing action that appears between Wave and Dance, including Wave and Dance themselves.

Remove actions outside that Wave-to-Dance range from the "I'm Here" button. Actions that require both players should be moved to the new Together button described in Section 3.

These actions should remain individual actions that a player can perform independently. Do not place actions requiring another player's participation under this button.

---

# 3. CREATE A NEW "TOGETHER" INTERACTION BUTTON

Create a separate button labeled **Together**.

This button will contain all interactions that require both players to participate simultaneously.

### Example interactions

- Kiss
- Hug
- Hold hands
- Cuddle
- Other romantic or cooperative interactions that require two players.

IMPORTANT: These are only examples. They are not the complete list of possible interactions. Inspect the existing game and identify all actions that require both players. Move all appropriate two-player interactions into the Together button.

You may also introduce additional appropriate interactions as long as they follow the same interaction logic.

### Availability logic

When only one player is in the room:
- The Together button must be unavailable.
- It should appear disabled or visually inactive.
- Players must not be able to trigger two-player interactions.

When both AJ and Patricia are in the room:
- Automatically enable the Together button.
- Allow either player to initiate an interaction.
- Both players should perform the corresponding animation together.

### Interaction requirements

1. Both avatars must participate in the animation.
2. Animations must be synchronized between both players.
3. Both avatars should automatically move into the appropriate positions when necessary.
4. Ensure that their positioning, direction, and distance are appropriate for the interaction.
5. Avoid overlapping sprites, awkward positioning, or incorrect animation alignment.
6. Both players should see the same interaction happening in real time.
7. Once the interaction finishes, both avatars should return to their normal idle state.

Do not allow one player to trigger a two-player animation when the other player is absent.

---

# 4. FIX ON-SCREEN MOVEMENT BUTTON INTERACTIONS

There is an existing issue with the on-screen movement buttons (directional arrows).

When I use these buttons, I sometimes accidentally click other interactive objects or furniture underneath or near them.

For example, I accidentally trigger the Spotify interaction when I only intend to move my character.

### Required fix

Make the on-screen directional movement buttons exclusive interaction zones.

When a player presses or holds a directional arrow:

1. Only the movement button should receive the click or touch event.
2. No furniture, objects, buttons, or other game interactions should be triggered.
3. Prevent click events from propagating to the game world.
4. Prevent accidental interaction with objects underneath the movement controls.
5. Ensure the movement controls work correctly on mobile and desktop.
6. Support continuous movement while holding the directional buttons.

Implement proper pointer-event handling, event propagation prevention, and input prioritization.

IMPORTANT: Movement controls should always take priority over world interactions whenever the player is interacting with the on-screen directional controls.

Do not interfere with normal furniture interactions when players click or tap outside the movement controls.

---

# 5. CHANGE "PLAY SPOTIFY" TO "PLAY MUSIC"

Update the existing Spotify interaction button.

### Required changes

- Change the button label from "Play Spotify" to "Play Music".
- Keep the existing music functionality and integration.
- Ensure the button name is consistent throughout the game's UI.

### Important: Music must not block other activities

Modify the interaction system so that playing music does not disable other available actions.

For example, while music is playing, players should still be able to:

- Play games.
- Read a book.
- Sit on furniture.
- Interact with other furniture.
- Perform other available independent activities.

These are examples, not a complete list. All existing independent activities should remain accessible while music is playing.

### Technical requirements

Treat music playback as an independent background activity rather than an exclusive player state.

Do not make the character remain locked in a music-playing animation or prevent other actions from being triggered.

If the player starts another activity:
- Keep the music playing.
- Allow the new activity to execute normally.
- Do not automatically stop the music unless the player explicitly stops it or an existing game mechanic requires it.

The music system and character activity system should operate independently.

---

# 6. REDESIGN THE AVATAR AND CLOTHING SYSTEM

I want to improve the existing avatar system so that clothing can be changed without needing to generate an entirely separate character sprite for every outfit.

The goal is to have a reusable base avatar with interchangeable clothing sprites.

## 6.1 ESTABLISH A NEW BASE AVATAR

Use the avatar currently displayed in the existing "Changed Clothes" option as the visual reference for the new base avatar.

### Required process

1. Identify the avatar currently used in the changed-clothes feature.
2. Use its appearance, proportions, body structure, and overall visual design as the reference.
3. Update the main in-game avatar to match this appearance.
4. After establishing the updated avatar, create a new base avatar without clothing.
5. This unclothed base avatar will serve as the foundation for all future clothing sprites.

The base avatar should preserve the established character identity.

Do not arbitrarily change the character's:
- Body proportions.
- Head size.
- Facial features.
- Skin tone.
- Hair.
- Overall pixel-art appearance.

The base avatar should be recognizable as the same existing character.

## 6.2 CREATE ADDITIONAL CLOTHING SPRITES

Expand the current wardrobe with more clothing options.

Include different categories, such as:

Tops:
- T-shirts
- Oversized shirts
- Sweaters
- Hoodies
- Jackets
- Cardigans

Bottoms:
- Jeans
- Shorts
- Trousers
- Skirts

Full outfits:
- Casual outfits
- Comfortable homewear
- Sleepwear
- Date outfits
- Seasonal outfits

Accessories:
- Hats
- Glasses
- Other compatible accessories

You may introduce additional clothing designs that match the existing game's aesthetic.

IMPORTANT: The clothing examples above are not exhaustive. Explore additional clothing styles and accessories that would complement the game's existing wardrobe.

## 6.3 CLOTHING SPRITE COMPATIBILITY

This is particularly important.

Every clothing item must be compatible with the new base avatar.

Do not simply generate static clothing images.

Each clothing sprite must be designed to fit the avatar's body proportions and support the same animation states as the base avatar.

For example, if the base avatar has:
- Idle animation.
- Walking animation.
- Sitting animation.
- Dancing animation.
- Reading animation.
- Playing games animation.
- Drinking animation.
- Other existing interaction animations.

The corresponding clothing sprites must have compatible versions for those animations.

### Clothing animation requirements

Generate or update clothing sprites for:

1. Idle.
2. Walking in all supported directions.
3. Sitting.
4. Dancing.
5. Waving.
6. Reading.
7. Playing games.
8. Drinking.
9. Hugging.
10. Kissing.
11. Other existing character interactions.

These are examples, not a complete list. Inspect all existing character actions, poses, movements, and animations. Ensure the clothing system supports every applicable animation, including interactions not explicitly mentioned here.

### Clothing animation quality

The clothing must visually follow the character's movement.

For example:
- Sleeves should move appropriately during arm movements.
- Shirts should align with the torso during walking.
- Pants should match the leg positions during movement.
- Clothing should not detach from the character during animations.
- Accessories should maintain their correct position.

### Rendering requirements

Use a layered avatar rendering system:

1. Base body.
2. Clothing layers.
3. Accessories.
4. Appropriate animation frames.

Ensure the layers are correctly positioned and rendered in the appropriate order.

The player should be able to change clothes without changing the underlying base avatar.

Changing clothing must not break existing animations or interactions.

---

# 7. IMPROVE THE DRINK ACTION NEAR THE FRIDGE

Modify the existing Drink action button.

### Current behavior

The Drink action should be associated with the refrigerator rather than appearing as a general furniture interaction.

### Required changes

1. Move or assign the Drink action button to the refrigerator interaction.
2. When the player approaches the refrigerator, display the Drink action button.
3. When the player moves away from the refrigerator, hide the button.
4. Ensure the button appears in the appropriate position within the existing interaction UI.

### Generate new drinking sprites and animations

Create the necessary sprites to support a complete drinking interaction.

Include:

- Idle position near the refrigerator.
- Refrigerator interaction.
- Opening the refrigerator, if supported by the existing interaction design.
- Taking a drink.
- Holding the drink.
- Drinking animation.
- Returning to the normal idle position.

Make sure the drink item is visually represented in the character's hand during the appropriate animation frames.

### Animation requirements

- The character should move naturally.
- Arm positioning must match the drink sprite.
- The drink should not float or appear detached.
- The animation should transition smoothly back to idle.
- Both players should see the correct animation if the interaction is synchronized through the multiplayer system.

Do not allow the Drink action to appear when approaching unrelated furniture.

---

# 8. SPRITE GENERATION AND ANIMATION CONSISTENCY

For all the new features, generate new sprite sheets whenever necessary.

Do not rely on static images when an actual animation is required.

### General sprite requirements

All newly generated sprites must:

- Follow the existing pixel-art aesthetic.
- Match the game's current visual style.
- Maintain consistent pixel density.
- Use transparent backgrounds when appropriate.
- Have consistent dimensions and alignment.
- Match the avatar's actual in-game scale.
- Be compatible with the existing sprite rendering system.
- Avoid unnecessary padding or inconsistent frame sizes.

### Sprite sheet requirements

For animated characters:

- Use consistent frame dimensions.
- Keep the character positioned consistently between frames.
- Ensure each animation has the correct number of frames.
- Maintain correct directional orientation.
- Avoid clipping body parts or accessories.
- Ensure clothing layers align with the base avatar in every frame.

For furniture and decorative objects:

- Match the existing furniture scale.
- Ensure correct isometric or perspective positioning.
- Maintain proper depth sorting.
- Ensure objects can be placed and rendered correctly within the game world.

If existing sprite sheets need modifications, update them rather than introducing incompatible replacements.

IMPORTANT: Inspect the complete existing sprite and animation library. Do not generate assets only for the examples in this prompt. Generate or update any additional sprites necessary to support all existing and newly introduced actions and interactions.

---

# 9. MULTIPLAYER SYNCHRONIZATION

All new interactive features must work correctly for both AJ and Patricia.

Ensure the following are synchronized:

- Question of the Day answers.
- Together interactions.
- Furniture interactions.
- Music-related visual states, where applicable.
- Clothing changes.
- Character animations.
- Drinking animations.

### Important multiplayer rules

1. Both players should see the same world state.
2. Clothing changes should be reflected on the other player's screen.
3. Two-player interactions must be synchronized.
4. Do not duplicate interactions because of multiple event listeners.
5. Prevent desynchronization when one player disconnects and reconnects.
6. Preserve existing multiplayer architecture and avoid unnecessary additional network requests.

Keep the existing three-player technical setup for screen sharing, but maintain the intended two-player gameplay logic.

---

# 10. GENERAL UI AND USER EXPERIENCE REQUIREMENTS

Maintain the existing game's visual identity.

All new buttons and interaction menus should follow the current HUD design.

### UI requirements

- Keep buttons compact.
- Avoid unnecessarily large interaction menus.
- Maintain consistent spacing and alignment.
- Use clear and recognizable icons.
- Avoid overlapping UI elements.
- Ensure mobile responsiveness.
- Keep the interface clean and uncluttered.

The new Together button should visually fit alongside the existing interaction buttons.

---

# 11. IMPORTANT CLARIFICATION ABOUT ACTIONS AND INTERACTIONS

All the actions, animations, clothing types, and interactions mentioned in this prompt are examples and are not intended to be a complete or restrictive list.

Do not limit the implementation to only the examples provided.

Inspect the existing game and identify all current:
- Player actions.
- Character interactions.
- Furniture interactions.
- Character animations.
- Movements and poses.
- Available activities.
- Two-player interactions.
- Clothing and accessory systems.

Make sure the improvements cover the entire existing interaction system, not just the specific features mentioned in this prompt.

You may introduce additional appropriate actions, interactions, animations, and variations where they would improve the gameplay experience.

The goal is to improve and expand the existing game while preserving and supporting all its current functionality. Do not overlook existing features simply because they were not explicitly mentioned in this prompt.

---

# 12. IMPLEMENTATION RULES AND FINAL VALIDATION

Before considering the task complete, perform a full integration check.

### Do not:

- Rebuild the game from scratch.
- Remove existing working features.
- Break existing player synchronization.
- Replace unrelated assets unnecessarily.
- Introduce duplicate interaction systems.
- Create animations that are incompatible with the existing avatar dimensions.
- Make music playback block other player activities.
- Allow the third technical player slot to interfere with the two-player gameplay logic.

### Do:

1. Inspect the existing implementation before making changes.
2. Reuse existing components and systems whenever possible.
3. Refactor only when necessary.
4. Generate additional sprite sheets when existing assets cannot support the required animations.
5. Update animation controllers and sprite mappings alongside new assets.
6. Ensure every new button triggers the correct interaction.
7. Test all interactions on both players' devices.
8. Verify that all new features work on mobile.
9. Check that existing game features remain functional.
10. Fix any broken references, missing assets, or console errors introduced by the changes.
11. Verify that all existing actions and interactions remain accessible after implementation.
12. Ensure new features do not conflict with existing player states or interaction logic.

### FINAL EXPECTED RESULT

After implementation, the game should have:

- A Question of the Day that automatically closes after both players answer.
- An "I'm Here" button containing every existing action from Wave through Dance, inclusive, in the existing order.
- A new Together button for synchronized two-player interactions.
- Fixed directional movement controls that cannot accidentally trigger furniture interactions.
- A renamed Play Music button.
- Background music that continues while players perform other activities.
- An updated base avatar based on the existing changed-clothes avatar.
- A modular clothing system with compatible animation sprites.
- Additional clothing and accessories.
- A dedicated Drink interaction near the refrigerator with new animations and sprites.
- Fully synchronized interactions and visual changes between AJ and Patricia.
- Support for all existing actions, animations, and interactions, including those not explicitly listed in this prompt.

### FINAL INSTRUCTION

Prioritize functionality, visual consistency, and compatibility with the existing game.

Every new feature must feel like it belongs to the original game. Do not consider a feature complete simply because its button or interface exists. Its underlying functionality, animations, multiplayer synchronization, and persistence must also work correctly.

Use the existing game as the primary reference. Follow its established logic, identify missing improvements, and make sensible implementation decisions without unnecessarily changing systems that already work.
`;

export default gameImprovementPrompt;
