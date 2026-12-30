/**
 * Master sprite generation and animation development brief
 * for AJ & Patricia — Cozy Beach House Sim.
 */

export const spriteAnimationMasterPrompt = String.raw`# MASTER SPRITE GENERATION AND ANIMATION DEVELOPMENT PROMPT
## AJ & PATRICIA — COZY BEACH HOUSE SIM

# PRIMARY OBJECTIVE

Comprehensively inspect, standardize, expand, and integrate the game's character sprite and animation library.

Use the existing game and the supplied pixel-art reference image as the primary visual references. The target art direction is detailed, warm, rustic, high-quality cozy pixel art, using a top-down 2D life-simulation perspective with slightly elevated furniture rendering.

This is a complete sprite-library and animation-system task, not merely a request to create walking sprites. Cover all existing and reasonably supported character movements, actions, poses, furniture interactions, social interactions, pet activities, held objects, and multiplayer interactions.

Every applicable character action must support the four primary directions:

1. Front-facing (South): character facing toward the camera/player.
2. Back-facing (North): character facing away from the camera/player.
3. Left-facing (West): character facing left.
4. Right-facing (East): character facing right.

Create directionally appropriate artwork. Do not simply rotate one sprite to produce other directions. Do not mirror sprites where doing so would reverse asymmetric details, hair parts, clothing details, accessories, or character-specific features.

IMPORTANT: Do not add running or sprinting animations. The requested movement system is based on idle and walking, together with the existing supported actions and interactions.

# 1. INSPECT THE EXISTING GAME BEFORE GENERATING ASSETS

Before creating, replacing, or modifying sprites, inspect:

- Existing AJ and Patricia avatar artwork.
- Existing pet artwork, especially Lucy the cat.
- Existing sprite sheets, atlases, frame dimensions, and animation definitions.
- Phaser texture loading and animation configuration.
- Character movement and facing-direction logic.
- Existing action and interaction registries.
- Furniture interaction points and collision boundaries.
- Held-object rendering and attachment points.
- Clothing and avatar customization systems.
- Character depth sorting and layer ordering.
- Multiplayer state synchronization.
- Existing asset naming and directory conventions.
- Actual in-game character dimensions and display scale.

Create an inventory of all current character actions, furniture interactions, activities, animation states, and assets before implementation. Identify which assets can be reused, which need updates, and which new assets are required.

Do not invent a new architecture before understanding the existing one. Reuse and extend working systems wherever practical.

# 2. ESTABLISH THE BASE AVATAR SYSTEM

Create a standardized modular base avatar for both AJ and Patricia.

Use each character's established in-game appearance as the identity reference. Preserve their recognizable facial structure, hairstyle, skin tone, proportions, and other distinguishing visual features.

The base avatar should be created without wearable clothing so clothing can be applied through separate compatible sprite layers. Preserve necessary body coverage and use an appropriate neutral base design; do not create explicit anatomy.

## 2.1 Base avatar requirements

Each character must have:

- Consistent head and body proportions.
- Correct skin tone.
- Correct hairstyle and hair silhouette.
- Consistent facial features.
- Proper arm, hand, leg, and foot proportions.
- Directionally correct body construction.
- Consistent pixel density and outline treatment.
- Transparent background where appropriate.

## 2.2 Four base directions

Generate separate base sprites for:

| Direction | Required visual treatment |
|---|---|
| Front | Correct face, torso, arms, legs, and front hair details |
| Back | Back of head and hair, rear body details, no front-facing facial features |
| Left | Accurate left-facing profile and body alignment |
| Right | Accurate right-facing profile and body alignment |

Pay particular attention to hair visibility, facial visibility, shoulder width, arm placement, foot orientation, and body depth.

The back sprite must be designed as a back view, not as a front sprite with the face erased. Side views must have convincing profiles.

## 2.3 Dimensions and anchor points

Inspect the existing in-game avatar dimensions and establish a consistent frame size that fits the current rendering system.

All frames in a given animation must use consistent:

- Canvas width and height.
- Character scale.
- Ground contact point.
- Anchor point.
- Body proportions.
- Pixel density.
- Transparent padding.

Keep the feet aligned to a stable ground anchor so the character does not jump, slide, or shift when changing frames or animation states.

Do not arbitrarily resize the avatar or alter collision dimensions to compensate for poorly aligned art. Adjust artwork and rendering configuration deliberately, then test in-game.

# 3. FOUR-DIRECTION MOVEMENT ANIMATIONS

Create complete idle and walking animation cycles for all four directions.

## 3.1 Idle animations

Create separate idle animations for front, back, left, and right.

Include subtle, natural details where appropriate:

- Gentle breathing.
- Slight torso movement.
- Small head movement.
- Natural blinking when the face is visible.
- Minimal hair movement.
- Small posture adjustments.

Keep idle motion calm and understated. The character should not appear completely frozen, but the animation must not distract from gameplay.

## 3.2 Walking animations

Create complete walking cycles for front, back, left, and right.

Each cycle should contain enough frames for a smooth, readable loop. Include:

1. Neutral or contact pose.
2. First foot lifting and moving forward.
3. First foot contacting the ground.
4. Weight transfer.
5. Opposite foot moving forward.
6. Opposite foot contacting the ground.
7. Return to the cycle's starting pose.

Walking must include:

- Alternating leg movement.
- Natural arm swing.
- Subtle torso movement.
- Appropriate head stability.
- Consistent foot contact.
- Correct clothing movement.
- No foot sliding.
- No unnecessary vertical bouncing.

Front-facing walking must keep facial features visible and correctly aligned. Back-facing walking must show the back of the head, hair, and clothing without front-facing facial details. Left- and right-facing walking must use proper side profiles and distinguish near and far limbs where needed.

Do not simply mirror one side if doing so reverses asymmetric details.

## 3.3 Direction changes

Ensure changing direction while moving produces a clean transition.

- Use the correct directional idle or walking animation.
- Avoid displaying a mismatched frame from the previous direction.
- Keep the ground anchor stable.
- Prevent flickering between directions.
- Use the existing movement input and facing-direction logic.
- Test diagonal input behavior if supported, while retaining the correct primary facing direction.

Do not add running or sprinting states.

# 4. COMPLETE INDIVIDUAL ACTION AND INTERACTION LIBRARY

Inspect the entire existing action system and create compatible sprites for every current action.

The following are examples of additional actions that may be supported by a cozy house and life-simulation game. Implement only those that fit the existing game systems and can be properly integrated. Do not create decorative buttons or unsupported actions that have no functioning interaction.

For every action, determine which directions are genuinely needed. Create front, back, left, and right versions wherever the action can reasonably be performed from those directions.

## 4.1 Social and expressive actions

Include existing actions and consider adding:

- Wave.
- Dance.
- Clap.
- Laugh.
- Cry.
- Cheer.
- Celebrate.
- Look surprised.
- Look confused.
- Think.
- Look around.
- Stretch.
- Yawn.
- Nod.
- Shake head.
- Shrug.
- Blow a kiss.
- Make a heart gesture.
- Give a thumbs-up, if supported by the art style and hand scale.

Create distinct poses and animation timing for each action. Avoid reusing one generic gesture for unrelated emotions.

## 4.2 Everyday idle and home-life actions

Where appropriate, add support for:

- Standing and breathing.
- Looking at a nearby object.
- Checking a phone.
- Typing or texting.
- Looking at a message.
- Holding a small object.
- Carrying an item.
- Picking up an item.
- Putting down an item.
- Inspecting an object.
- Tidying or organizing.
- Sweeping.
- Wiping a surface.
- Watering a plant.
- Interacting with a household appliance.

Only add these when there is a suitable game object, interaction trigger, and gameplay purpose.

## 4.3 Sitting and furniture actions

Create appropriate sitting poses and animations for existing furniture, including sofas, armchairs, dining chairs, benches, outdoor seating, and other supported seats.

Include:

- Approaching the seat.
- Aligning with the seat's interaction point.
- Sitting down.
- Seated idle.
- Small posture adjustments.
- Standing up.
- Returning to the correct directional idle state.

Where supported, create sitting poses for front, back, left, and right orientations.

Match the character's position to the furniture's actual seat coordinates. Prevent floating, clipping, incorrect scale, and incorrect depth ordering.

## 4.4 Reading and bookshelf interactions

Create the complete reading sequence:

1. Approach the bookshelf or reading location.
2. Stand at the correct interaction point.
3. Select or retrieve a book.
4. Hold the book.
5. Open the book.
6. Read while standing, if supported.
7. Read while sitting, if supported.
8. Turn a page.
9. Look down at the book.
10. Close the book.
11. Return the book, if supported.
12. Transition back to idle.

Create the correct book-holding positions for all applicable directions. The book must remain aligned with the character's hands and must not float or clip through the body.

## 4.5 Refrigerator and drinking interactions

Create the full drinking sequence:

1. Approach the refrigerator.
2. Align with the refrigerator interaction point.
3. Open the refrigerator, if supported.
4. Reach for a drink.
5. Retrieve the drink.
6. Hold the drink.
7. Raise it toward the face.
8. Drink.
9. Lower the drink.
10. Finish the interaction.
11. Return to idle.

Create separate drink-object sprites where practical. Use correct hand attachment points and direction-specific positioning.

## 4.6 Gaming and entertainment interactions

Inspect all existing mini-games and entertainment objects.

Create appropriate poses for supported activities such as:

- Playing board games.
- Handling game pieces.
- Holding cards.
- Rolling dice.
- Using a controller.
- Interacting with a television.
- Watching television while seated.
- Playing other existing mini-games.
- Using other entertainment furniture.

Ensure hands, arms, held objects, and furniture align correctly. If a mini-game uses a seated pose, create a dedicated seated activity animation rather than forcing the standard standing sprite into the furniture.

## 4.7 Music and dance actions

Support existing music-related actions, such as dancing, listening to music, relaxed standing, sitting while listening, and expressive dance variations if supported.

Music playback must remain an independent background activity. Do not lock the character into a music-specific state that prevents reading, sitting, gaming, or other independent activities.

## 4.8 Sleep and rest actions

If the game supports beds or rest activities, create:

- Approaching the bed.
- Sitting on the bed.
- Getting into bed.
- Lying down.
- Sleeping.
- Sleeping idle loops.
- Waking up.
- Sitting up.
- Getting out of bed.

Create appropriate orientations based on the bed's actual placement and interaction design. Do not force all four directions if the bed only supports a specific orientation.

## 4.9 Plant and decorative object interactions

If supported by the environment, create animations for watering plants, inspecting flowers, placing a decorative object, picking up a decorative object, arranging an object on a table, and interacting with a vase or other decoration.

These actions should use correct held-object sprites and furniture interaction anchors.

## 4.10 Other discoverable actions

Do not stop at the examples above. Inspect all current game features and identify other suitable actions, including actions available through the existing HUD, furniture, mini-games, pet system, or environment.

For each additional action, define:

- Trigger and interaction source.
- Required character pose.
- Required directional variants.
- Animation frames.
- Held objects, if any.
- Start and end transitions.
- Multiplayer visibility and synchronization requirements.

Do not add an action to the UI unless its underlying behavior and animation are implemented.

# 5. TWO-PLAYER INTERACTION ANIMATIONS

Create a dedicated coordinated animation library for interactions requiring AJ and Patricia together.

Inspect the existing Together interaction system and include every supported two-player action.

Examples include hugging, kissing, holding hands, cuddling, dancing together, sitting closely together if supported, and other romantic or cooperative interactions.

These are examples, not a complete list.

## 5.1 Directional combinations

Create appropriate paired orientations, including:

- AJ facing left while Patricia faces right.
- AJ facing right while Patricia faces left.
- Both facing the same direction where appropriate.
- Front-facing paired poses where appropriate.
- Back-facing paired poses where appropriate.

Do not simply place two independent character sprites beside one another. Design coordinated poses with correct relative positioning.

## 5.2 Interaction sequence

Each paired action should include:

1. Initial individual idle states.
2. Interaction initiation.
3. Both characters approaching or repositioning, if required.
4. Correct alignment at paired interaction anchors.
5. Main interaction animation.
6. Interaction completion.
7. Separation or repositioning, if required.
8. Return to each character's correct idle state and facing direction.

## 5.3 Paired animation quality

For hugging, align both bodies at the correct distance, position arms so they wrap around the other character, avoid incorrect body overlap, and ensure clothing and hair do not clip.

For kissing, align faces and character heights, account for hairstyle and head proportions, avoid clipping, and make the interaction readable from the selected camera view.

For holding hands, align hand positions, keep a natural distance, and ensure hands remain connected throughout the relevant frames.

Each interaction needs its own appropriate animation. Do not reuse one generic paired pose for every interaction.

# 6. MODULAR CLOTHING SPRITE SYSTEM

Create a modular clothing system compatible with the base avatars.

Clothing must be separate interchangeable layers rather than unrelated full-body character sprites, except where a special costume genuinely requires a complete outfit sprite.

## 6.1 Clothing categories

Expand the wardrobe for both AJ and Patricia.

Tops:
- Basic shirts.
- T-shirts.
- Oversized shirts.
- Long-sleeved shirts.
- Sweaters.
- Hoodies.
- Jackets.
- Cardigans.
- Other suitable tops.

Bottoms:
- Jeans.
- Shorts.
- Trousers.
- Skirts.
- Other compatible designs.

Full outfits:
- Sleepwear.
- Casual outfits.
- Homewear.
- Date outfits.
- Seasonal outfits.
- Special outfits.

Accessories:
- Hats.
- Glasses.
- Hair accessories.
- Other compatible accessories.

These examples are not exhaustive. Create additional designs that fit the game's style and character identities.

## 6.2 Four-direction clothing compatibility

Every clothing item must have the correct directional artwork:

- Front.
- Back.
- Left.
- Right.

Do not use the front-facing clothing sprite for every direction. Ensure the back and side views are properly designed.

## 6.3 Animation-compatible clothing

Clothing must support all applicable base-avatar animations, including idle, walking, sitting, dancing, waving, reading, drinking, gaming, sleeping where applicable, hugging, kissing, and other existing and newly supported actions.

Clothing must move and align correctly:

- Sleeves follow arm movement.
- Pants follow leg movement.
- Skirts move naturally where appropriate.
- Jackets maintain their shape and position.
- Hoodies align with the torso and head.
- Accessories remain attached to their correct body layers.
- No clothing layer floats, detaches, clips, or changes scale unexpectedly.

## 6.4 Dynamic layering

Implement a direction- and animation-aware rendering order.

Potential layers include:

1. Rear accessories.
2. Rear hair and body details.
3. Base body.
4. Bottom clothing.
5. Top clothing.
6. Front hair and head details.
7. Front accessories.
8. Held objects.
9. Foreground hands or interaction details.
10. Effects, where applicable.

Do not force one static layer order if it creates incorrect overlaps. Layer order may need to change according to facing direction and animation frame.

# 7. HAIR AND ACCESSORY ANIMATIONS

Create directionally correct hair and accessory sprites.

Include front hair, back hair, left profile hair, and right profile hair.

Preserve each character's hairstyle and recognizable silhouette across all views.

For longer hair, account for movement and prevent clipping into the body or clothing.

Accessories must have compatible directional and animation states. Hats, glasses, and hair accessories must remain properly aligned during walking, sitting, dancing, and other applicable actions.

# 8. PET SPRITES AND ANIMATIONS

Inspect the existing pet system and create or update sprites for Lucy and other supported pets.

Lucy is a cat. Preserve recognizable feline anatomy and character identity.

## 8.1 Directional cat sprites

Create front-facing, back-facing, left-facing, and right-facing versions.

## 8.2 Cat animations

Include existing supported actions and consider:

- Idle.
- Walking.
- Sitting.
- Sleeping.
- Stretching.
- Grooming.
- Looking around.
- Meowing.
- Tail movement.
- Ear movement.
- Playing.
- Following the player.
- Approaching the player.
- Resting near furniture.
- Reacting to player interaction.
- Other suitable pet activities.

Do not make the cat resemble a small human character. Maintain recognizable feline anatomy, natural movement, and consistent fur patterns.

# 9. FURNITURE AND INTERACTIVE OBJECT SPRITES

Inspect every interactive furniture item and household object.

Examples include refrigerators, televisions, bookshelves, sofas, armchairs, beds, tables, chairs, bathtubs, kitchen cabinets, musical equipment, mini-game objects, outdoor furniture, decorative objects, plants, and vases.

These examples are not exhaustive.

## 9.1 Furniture states

Where applicable, create different visual states:

- Refrigerator open and closed.
- Television on and off.
- Cabinets open and closed.
- Bookshelf states, if required.
- Lamps on and off.
- Other state-dependent furniture.

Preserve furniture dimensions, collision boundaries, interaction points, and depth sorting.

## 9.2 Held and usable objects

Create separate sprites for objects used during interactions, such as books, drinks, cups, plates, food, game pieces, cards, dice, controllers, phones, decorative items, and other existing usable objects.

Held objects must align with the correct hand and orientation. Their position should update with the character's animation and facing direction.

# 10. DIRECTIONAL ANIMATION INVENTORY

Before generating assets, create a complete action-by-direction inventory.

| Animation | Front | Back | Left | Right |
|---|---|---|---|---|
| Idle | Required | Required | Required | Required |
| Walking | Required | Required | Required | Required |
| Waving | Required | Required | Required | Required |
| Dancing | Required | Required | Required | Required |
| Sitting | Applicable | Applicable | Applicable | Applicable |
| Reading | Applicable | Applicable | Applicable | Applicable |
| Drinking | Applicable | Applicable | Applicable | Applicable |
| Gaming | Applicable | Applicable | Applicable | Applicable |
| Stretching | Applicable | Applicable | Applicable | Applicable |
| Expressive actions | Applicable | Applicable | Applicable | Applicable |
| Furniture interactions | Applicable | Applicable | Applicable | Applicable |
| Sleep/rest | Applicable | Applicable | Applicable | Applicable |
| Household activities | Applicable | Applicable | Applicable | Applicable |
| Paired interactions | Coordinated variants | Coordinated variants | Coordinated variants | Coordinated variants |

Do not generate unnecessary directional variants for an interaction that cannot physically be performed in that orientation. Document the supported orientations and make sure the game selects a valid animation.

# 11. SPRITE SHEET TECHNICAL SPECIFICATIONS

All sprite sheets must follow the actual technical requirements of the existing game.

Inspect the current frame dimensions, atlas layout, texture-loading logic, animation configuration, rendering scale, anchor points, and naming conventions before choosing specifications.

## 11.1 Frame consistency

Every frame within an animation must:

- Have identical canvas dimensions.
- Maintain consistent character positioning.
- Use consistent ground anchors.
- Preserve body proportions.
- Avoid unnecessary transparent padding.
- Avoid clipping.
- Maintain consistent pixel density.

## 11.2 Sprite sheet organization

Use a clear and maintainable asset organization, adapting it to the existing project:

assets/
  sprites/
    characters/
      aj/
        base/
        movement/
        actions/
        interactions/
        clothing/
        accessories/
      patricia/
        base/
        movement/
        actions/
        interactions/
        clothing/
        accessories/
    pets/
      lucy/
        movement/
        actions/
    furniture/
    objects/
    effects/

Do not force this exact folder structure if the existing project uses a different established convention.

## 11.3 Naming conventions

Use descriptive, consistent names.

Examples:

aj_idle_front
aj_idle_back
aj_idle_left
aj_idle_right

aj_walk_front
aj_walk_back
aj_walk_left
aj_walk_right

patricia_walk_front
patricia_walk_back
patricia_walk_left
patricia_walk_right

aj_read_front
aj_read_back
aj_read_left
aj_read_right

Clothing examples:

aj_shirt01_idle_front
aj_shirt01_walk_front
aj_shirt01_sit_front

Use the same naming logic for all directions, actions, clothing items, and animation states. Ensure code references the actual generated filenames and frame mappings.

# 12. ANIMATION SPEED AND TRANSITION QUALITY

Animations must feel natural and consistent with a cozy life-simulation game.

Walking should have a relaxed, natural rhythm. Idle animations should be subtle. Actions should have clear starting, active, and completion frames.

Implement smooth transitions between idle and walking, walking and idle, walking and interaction, interaction and idle, sitting and standing, reading and idle, drinking and idle, sleeping and waking, individual and paired interactions, and other supported player states.

Avoid sudden frame changes, teleporting, snapping, or incorrect facing directions.

When an interaction finishes, return the player to the correct idle animation using the appropriate last facing direction.

Do not add running or sprinting animations.

# 13. MULTIPLAYER SPRITE AND ANIMATION SYNCHRONIZATION

Both AJ and Patricia must see consistent character animations.

Synchronize the necessary state information:

- Current animation.
- Facing direction.
- Movement state.
- Interaction state.
- Clothing selection.
- Accessories.
- Held objects.
- Paired interactions.
- Animation start and completion.

Avoid transmitting every sprite frame if the existing networking system can synchronize animation state and timing more efficiently.

Ensure remote clients can reconstruct the correct animation from synchronized state.

When a player disconnects or reconnects:

- Restore their current appearance.
- Restore selected clothing and accessories.
- Restore the appropriate character state.
- Prevent stale animations from continuing indefinitely.

Paired interactions must remain synchronized despite network latency. Use the existing multiplayer architecture and avoid unnecessary network traffic.

# 14. ASSET GENERATION WORKFLOW AND TECHNICAL RECOMMENDATION

Do not generate the entire sprite library as one enormous sprite sheet or one unverified batch.

Generate and validate assets in manageable batches. This makes it easier to detect incorrect frame alignment, inconsistent proportions, missing directions, and animation problems before they spread throughout the game.

Follow this implementation sequence:

## Phase 1: Audit and inventory

Inspect the current codebase and asset library. Create an inventory of every existing character, action, animation, direction, furniture interaction, pet action, and held object.

Identify missing directional variants and incompatible assets.

## Phase 2: Establish a visual and technical standard

Before mass generation, define:

1. Native sprite and frame dimensions.
2. Actual in-game character scale.
3. Outline color and thickness.
4. Main palette and material-specific colors.
5. Light direction and shadow treatment.
6. Pixel-cluster and detail density.
7. Character-to-furniture scale.
8. Ground anchors and interaction points.
9. Layering and depth-sorting rules.
10. Naming and atlas conventions.

Use the same standards for every generated asset.

## Phase 3: Base avatars and movement

Generate AJ and Patricia's base avatars in all four directions. Validate front, back, left, and right idle and walking cycles in the actual game before proceeding.

## Phase 4: Individual actions

Generate and integrate social actions, household activities, furniture interactions, reading, drinking, gaming, rest, and all other supported individual actions.

## Phase 5: Clothing and accessories

Generate modular clothing and accessory layers. Test them with the base avatar across all applicable directions and animation states.

## Phase 6: Paired interactions

Generate coordinated two-player animations and validate their alignment, timing, and multiplayer synchronization.

## Phase 7: Pets, furniture, and objects

Update pet animations, furniture states, held objects, and other environmental assets.

## Phase 8: Integration

Connect all assets to the existing rendering, texture, animation, interaction, and multiplayer systems. Update references, frame mappings, and animation definitions together.

## Phase 9: In-game validation

Test every animation at the actual gameplay scale. Do not rely only on viewing the sprite sheet outside the game.

Check:

- Correct frame dimensions.
- Correct direction.
- Correct frame order.
- Correct animation speed.
- Correct anchor points.
- Correct clothing alignment.
- Correct held-object positioning.
- Correct depth sorting.
- Correct multiplayer synchronization.
- Correct transitions.
- No clipping or flickering.
- No unexpected sprite scaling.
- No broken interaction triggers.

# 15. PRESERVE EXISTING GAME FUNCTIONALITY

The purpose is to expand and improve the existing game, not unnecessarily rebuild its animation architecture.

Preserve existing working actions and interactions.

Do not:

- Delete existing working animations.
- Break interaction triggers.
- Change collision dimensions unnecessarily.
- Change movement logic without a valid reason.
- Break furniture interaction points.
- Introduce incompatible sprite dimensions.
- Change established character identities.
- Remove existing clothing options.
- Break multiplayer synchronization.
- Make background music block other activities.
- Add unsupported actions without implementing their actual behavior.

If an action already works correctly, retain its functionality and improve its visual assets only when necessary.

# 16. FINAL EXPECTED RESULT

The completed game should have a comprehensive, organized, and consistent sprite library.

Both AJ and Patricia must have:

- Complete front-facing sprites.
- Complete back-facing sprites.
- Complete left-facing sprites.
- Complete right-facing sprites.
- Four-direction idle animations.
- Four-direction walking animations.
- Directionally appropriate social and expressive actions.
- Sitting and furniture interaction animations.
- Reading and drinking animations.
- Gaming and entertainment animations.
- Suitable household activity animations.
- Sleep and rest animations where supported.
- Coordinated two-player interaction animations.
- Modular clothing sprites.
- Modular accessories.
- Animation-compatible outfits.

Lucy and other supported pets must have complete directional movement and activity animations.

Furniture and interactive objects must have all necessary visual states and correctly aligned interaction assets.

Every asset must follow the same detailed, warm, rustic pixel-art art direction.

# 17. FINAL TECHNICAL RECOMMENDATION

Do not ask the coding agent to generate every possible animation and clothing combination as one enormous sprite sheet.

Instead, generate and validate assets in batches:

1. Base avatar and four-direction idle and walking animations.
2. Individual action animations.
3. Clothing and accessories.
4. Furniture and held objects.
5. Two-player interactions.
6. Pets and additional environmental animations.

For each batch:

- Generate the assets.
- Inspect the sprite sheet.
- Verify dimensions and frame alignment.
- Integrate the assets into the actual game.
- Test the animation at normal gameplay zoom.
- Fix issues before moving to the next batch.

Create a small representative test set first. For example, validate one complete walking cycle in all four directions and one clothing item across those directions before generating dozens of outfits.

This avoids producing a large collection of assets that later need to be corrected because the base avatar dimensions, frame alignment, or layering rules were wrong.

Do not increase detail simply by adding more pixels or visual noise. The objective is coherent detail: every outline, texture, highlight, and shadow must follow the same art direction without reducing gameplay readability.

Preserve collision boundaries, walkable paths, furniture interaction zones, object placement, animation timing, and multiplayer synchronization throughout visual updates.

# 18. MOST IMPORTANT RULE

Every new sprite must be checked at its actual in-game scale, not just in the generated sprite sheet.

A sprite sheet can look correct when viewed on its own but still appear oversized, undersized, blurry, misaligned, or inconsistent when rendered in the game.

Test every representative asset in the actual environment alongside the existing furniture, floor tiles, characters, pets, and other objects.

Verify that:

- Character proportions match the established avatar.
- The feet remain grounded.
- The character does not shift between animation frames.
- Clothing follows the body correctly.
- Held objects remain attached to the correct hand.
- The sprite has the same pixel density as the surrounding environment.
- The animation looks correct at the game's normal camera zoom.
- The character does not clip through furniture or other objects.

Do not approve or mass-produce an asset until it has passed this in-game visual check.

# FINAL INSTRUCTION

Treat this as a complete sprite-library and animation-system development task.

Inspect the existing game, identify every current character action and interaction, and create a comprehensive asset inventory.

The four primary directions — front, back, left, and right — are fundamental requirements for every applicable character action.

Every sprite must be visually consistent with the base avatar, clothing system, furniture, environment, and actual game scale.

The final result should look and behave like a professionally developed cozy 2D life-simulation game, with complete directional animations, seamless transitions, modular character customization, and synchronized multiplayer interactions.

Do not mark the task complete until the generated assets have been integrated and tested in the actual game.`;

export default spriteAnimationMasterPrompt;
