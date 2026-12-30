/**
 * AJ & PATRICIA — COZY BEACH HOUSE SIM
 * CHARACTER ACTION, POSE & ANIMATION SPECIFICATION
 *
 * Purpose:
 * Give an art-generation agent and the game implementation agent precise,
 * production-ready instructions for character poses, movement, animation,
 * transitions, object interaction, and technical integration.
 *
 * Assumptions:
 * - The game is a 2D isometric/pixel-art social life simulation.
 * - AJ and Patricia share the same animation system and compatible body rigs.
 * - Characters can face front, back, left, and right. Diagonal views may be
 *   added later, but must not be faked by rotating an existing directional view.
 * - Walking is supported. Running is intentionally excluded.
 * - Character actions must remain compatible with multiplayer synchronization.
 *
 * This file is a prompt/specification. It does not implement the game runtime.
 */

export const CHARACTER_ACTION_ANIMATION_MASTER_PROMPT = String.raw`
# MASTER INSTRUCTION — CHARACTER ACTIONS, POSES, MOVEMENT AND ANIMATIONS

You are working on AJ & Patricia — Cozy Beach House Sim. Your task is to create
and integrate a consistent, reusable, direction-aware character animation
system. The result must look intentional, readable, emotionally expressive,
and physically plausible at the game's actual in-game sprite scale.

Do not generate vague action labels alone. Every action must be represented by
clear poses, body-part positions, movement direction, frame progression,
transitions, object relationships, and return-to-idle behavior.

The descriptions below define the required visual behavior. They are a baseline,
not a limit: additional sensible actions and interactions may be added when they
fit the game, but they must follow the same pose and technical rules.

===============================================================================
1. GLOBAL CHARACTER DESIGN AND POSE RULES
===============================================================================

1.1 Consistent proportions
- Keep AJ and Patricia's head size, torso length, shoulder width, arm length,
  hand size, leg length, foot size, and overall pixel scale consistent between
  every animation.
- Do not resize the head, stretch the torso, shorten the legs, or change the
  character's silhouette between frames unless the action explicitly requires
  a controlled pose change.
- Keep the feet aligned to a stable ground anchor when the character is
  standing. The ground anchor is the point used by the game for collision,
  depth sorting, and positioning.
- The sprite's visual center may move during an action, but the ground anchor
  must remain predictable.

1.2 Head and face
- The head follows the direction the character is facing.
- Use small, controlled head tilts for emotion. Avoid extreme rotations that
  distort the face or hair.
- Eyes, eyebrows, and mouth must remain attached to the face and aligned in
  every frame.
- Mouth movement must be visible during speaking or voice-call activity.
- For a speaking animation, alternate between a closed mouth, slightly open
  mouth, and a wider open mouth. Keep the movement subtle and loopable.
- Do not animate the mouth continuously when the character is not speaking,
  unless the action requires it, such as laughing, yawning, or eating.

1.3 Hair
- Hair must preserve the character's hairstyle, silhouette, color, and volume.
- Hair may move slightly during walking, dancing, jumping, hugging, or other
  actions with momentum.
- Hair movement should lag slightly behind the head movement. It must not
  detach, change length, or cover facial features inconsistently.
- Back-facing views must show a complete and recognizable hairstyle from behind.

1.4 Torso and shoulders
- The torso should bend or rotate only as much as the action requires.
- Shoulder movement must lead or support arm movement. Arms must not appear
  disconnected from the shoulders.
- Keep the chest and waist proportions consistent.
- When reaching, leaning, sitting, or bending, shift the torso and hips together
  so the pose has a believable center of gravity.

1.5 Arms, elbows, wrists and hands
- Arms must have a clear upper-arm and forearm relationship.
- Elbows bend naturally. Avoid rigid straight arms unless the pose calls for it.
- Hands must visibly connect to the wrist.
- Use readable hand silhouettes. Fingers may be simplified at small pixel scale,
  but the gesture must remain recognizable.
- A hand holding an object must maintain contact with that object in every
  relevant frame. Do not let the object float beside the hand.
- When both hands are used, keep their roles clear and avoid merging them.

1.6 Hips and legs
- The hips guide sitting, bending, stepping, and weight shifts.
- Knees must bend during walking, sitting, kneeling, and crouching.
- Feet must point in the direction of travel or the direction implied by the pose.
- During walking, alternate the leading foot and trailing foot. Do not slide
  both feet across the ground.
- During a stationary action, keep the feet planted unless the action includes
  a step, bounce, sway, or weight shift.

1.7 Pixel-art readability
- Preserve crisp pixel edges and a consistent pixel density.
- Do not use anti-aliased vector-like outlines if the existing game art uses
  hard pixel edges.
- Avoid excessive tiny details that disappear at the actual game scale.
- Every key pose must be readable when displayed at the normal in-game size.
- Use transparent backgrounds for character sprite sheets unless a specific
  scene background is requested.
- Keep a consistent palette and outline weight across AJ, Patricia, clothing,
  props, and furniture.

===============================================================================
2. DIRECTIONAL VIEWS
===============================================================================

Create separate, correctly drawn directional animations for:
- Front: character faces the camera/player.
- Back: character faces away from the camera/player.
- Left: character faces screen-left.
- Right: character faces screen-right.

Rules:
- Do not generate only a front-facing character and mirror it to create all
  directions.
- Do not rotate a front-facing sprite to fake a side or back view.
- Side views must show a proper side profile: nose/face profile, body depth,
  arm overlap, and foot orientation.
- Back views must show the back of the head, hair, clothing, arms, and legs.
- The left and right views must be independently checked. Mirroring may be used
  only if the design is genuinely symmetrical and the result remains correct.
- If a hairstyle, clothing detail, accessory, or prop is asymmetric, draw the
  correct side rather than blindly mirroring it.
- The facing direction must remain stable during an action unless the action
  explicitly includes turning.

===============================================================================
3. IDLE ANIMATION
===============================================================================

Purpose: make the character feel alive without looking restless.

Standing idle loop:
1. Neutral standing pose: feet planted, arms relaxed, head upright.
2. Chest and shoulders rise slightly as if inhaling.
3. Torso and shoulders settle as if exhaling.
4. Head makes a very small natural adjustment.
5. Return to the original neutral pose.

Requirements:
- Use a subtle breathing loop, approximately 4–8 frames or a short equivalent
  cycle depending on the sprite's frame rate.
- Do not make the character bounce dramatically.
- Do not move the feet during ordinary idle.
- Add occasional optional micro-actions, such as a blink, small head turn,
  weight shift, or brief glance. These should not interrupt the base idle loop.
- Avoid repeating the same micro-action at an obviously mechanical interval.

===============================================================================
4. WALKING ANIMATION — NO RUNNING
===============================================================================

Create a smooth, readable walking cycle in all four directions.

Recommended walk cycle: 8 frames per direction.

Frame sequence:
1. Contact A: left foot reaches forward; right foot trails. Arms oppose legs.
2. Down A: body lowers slightly as weight transfers onto the leading foot.
3. Passing A: trailing foot passes beneath the hips; knees bend naturally.
4. Up A: body rises slightly as the trailing foot prepares to contact.
5. Contact B: right foot reaches forward; left foot trails. Arms reverse.
6. Down B: weight transfers onto the opposite foot.
7. Passing B: the other trailing foot passes beneath the hips.
8. Up B: body rises slightly and returns to the cycle's starting phase.

Movement rules:
- Arms swing opposite to the legs: left leg forward means right arm forward.
- Keep the arm swing small and natural. Do not swing arms like a sprint.
- The torso remains mostly upright with a slight counter-rotation.
- The head remains stable and does not bob excessively.
- The feet must alternate contact with the ground. No skating or foot sliding.
- Use a consistent walk speed and frame cadence.
- Do not create a running animation or use running poses as faster walking.
- When movement stops, blend or transition to idle rather than freezing on a
  mid-stride frame.
- When movement starts, transition from idle into the correct walk phase.

===============================================================================
5. ACTION ANIMATION FORMAT
===============================================================================

Every action must define:
A. Start pose.
B. Anticipation pose, if needed.
C. Main action pose(s).
D. Hold pose, if the action needs a readable pause.
E. Recovery pose.
F. Return to idle or transition to the next action.
G. Directional variants.
H. Props, furniture, and interaction anchors.
I. Whether the action can loop, be interrupted, or be paired with another player.

Do not create one generic animation for every direction. Design the action so
that the silhouette and hand placement remain readable from the selected view.

===============================================================================
6. SOCIAL AND EMOTIONAL ACTIONS
===============================================================================

6.1 Wave
Start:
- Character stands upright with feet planted.
- The waving-side shoulder lifts slightly.
- Elbow bends and hand rises beside the head.

Main pose:
- Upper arm remains lifted.
- Forearm and hand move gently from side to side.
- Use a small wrist rotation. The hand must remain clearly visible.

End:
- Hand lowers.
- Shoulder relaxes.
- Character returns to idle.

Do not:
- Raise the arm straight vertically like a salute.
- Make the whole body sway excessively.
- Hide the hand behind the head.

6.2 Clap
Start:
- Both hands move from the sides toward the chest.
- Elbows bend outward slightly.

Main pose:
- Palms meet in front of the chest.
- Separate the hands a short distance.
- Repeat the contact and separation for a small number of claps.

End:
- Hands lower naturally.

The palms must visibly meet. Do not make the hands pass through one another.

6.3 Cheer / celebrate
Start:
- Knees bend slightly.
- Arms draw inward in anticipation.

Main pose:
- Both arms lift upward in a V shape.
- Character rises slightly through the knees.
- Add one small bounce or upward body lift.
- Optional brief fist-pump pose.

End:
- Arms lower.
- Feet settle.
- Return to idle.

Keep the movement joyful, not an exaggerated athletic jump.

6.4 Dance
Create a reusable short dance loop with distinct poses:
1. Neutral dance stance, knees soft.
2. Weight shifts to the left; left hip moves outward.
3. Opposite shoulder and arm respond to the weight shift.
4. Return through center.
5. Weight shifts to the right; right hip moves outward.
6. Opposite shoulder and arm respond.
7. One arm may lift while the other remains bent.
8. Return to the starting dance stance.

Optional variation:
- Small alternating side steps.
- Gentle shoulder bounce.
- Small hand gestures.
- A brief turn only if a matching directional transition is supplied.

Rules:
- Dance must not look like walking in place.
- Feet should remain close to the ground; no running or large jumps.
- Do not make the body rotate randomly between directions.
- The loop must return cleanly to its first pose.
- Background music alone must not force the character to dance.
- Dancing is an explicit player action or a clearly defined emote.
- Music playback and dance state must be independent.

6.5 Laugh
- Head tilts slightly backward or forward depending on the selected style.
- Eyes may close briefly.
- Mouth opens in a clear laughing expression.
- Shoulders rise and fall in two or three small pulses.
- Torso may lean forward slightly.
- Return to a relaxed neutral face and posture.

6.6 Cry
- Head lowers.
- Shoulders draw inward.
- Arms move closer to the torso.
- Body makes a small, restrained trembling motion.
- Optional tears must remain attached to the face and not obscure it.
- Do not make the character collapse unless a separate dramatic action is
  explicitly requested.
- Recovery: shoulders relax, head lifts slowly, return to idle.

6.7 Surprised
- Head moves slightly backward.
- Eyes widen.
- Mouth opens.
- Shoulders lift briefly.
- Hands may rise a little, with elbows bent.
- Hold briefly, then relax.

6.8 Confused
- Head tilts to one side.
- One eyebrow may lift.
- One hand may rise toward the chin or side of the head.
- Keep the other arm relaxed.
- Return to neutral without a sudden snap.

6.9 Thinking
- One hand moves toward the chin.
- Elbow bends and remains close to the torso.
- Head tilts slightly downward or sideways.
- Eyes look upward or to one side.
- Hold the thinking pose, then lower the hand.

6.10 Shrug
- Both shoulders lift.
- Both forearms turn outward with palms slightly up.
- Head tilts a little.
- Hold briefly, then lower the arms.

6.11 Nod
- Head dips and rises once or twice.
- Keep torso and feet stable.
- Use a small range of motion.

6.12 Head shake
- Head turns left, returns through center, turns right, and returns to center.
- Keep the torso mostly still.
- Do not rotate the entire character unless a full-body turn is intended.

6.13 Stretch
- Both arms rise overhead.
- Elbows extend but do not lock unnaturally.
- Torso lengthens and leans slightly backward.
- Hold briefly.
- Arms lower to the sides.

6.14 Yawn
- One or both hands move toward the mouth.
- Mouth opens gradually.
- Head tilts slightly back.
- Shoulders rise subtly.
- Mouth closes and hands lower.

6.15 Blow a kiss
- Hand moves from the chest toward the mouth.
- Fingers or hand touch near the mouth.
- Hand extends outward toward the target.
- Optional small heart particle may appear as a separate effect.
- Do not attach the heart permanently to the hand.

6.16 Heart gesture
- Both arms move inward.
- Hands meet in front of the chest or above the head, depending on the chosen
  gesture.
- Form a readable heart silhouette.
- Hold briefly and return to idle.
- Ensure the hands do not merge into an unreadable shape.

===============================================================================
7. OBJECT INTERACTION — PICK UP, CARRY AND PUT DOWN
===============================================================================

7.1 Pick up an object
1. Character approaches the object and stops at the interaction anchor.
2. Character turns toward the object if necessary.
3. Knees bend and torso leans forward.
4. One or both hands reach toward the object's grip points.
5. Hands make visible contact.
6. Character lifts the object while straightening the knees and torso.
7. Object moves with the hands and settles into the carry pose.

7.2 Carry an object
- The object must remain attached to the correct hand or hands.
- Arms must support the object's weight.
- Keep the object in front of the torso when appropriate.
- The object must not flicker, teleport, or change scale between frames.
- Use an object-specific carry pose where necessary.

7.3 Put down an object
1. Character faces the placement surface or ground anchor.
2. Arms move forward and downward.
3. Object follows the hands.
4. Object contacts the placement point.
5. Hands release.
6. Character straightens and returns to idle.

Do not allow an object to disappear before it reaches the placement point.

===============================================================================
8. PHONE AND TEXTING
===============================================================================

Phone idle:
- Character holds the phone at chest or waist height.
- Head tilts down toward the screen.
- One hand supports the phone.
- The other hand taps or swipes.

Texting:
- Phone remains in the support hand.
- Free thumb or finger makes small repeated taps.
- Head and eyes remain directed toward the screen.
- Avoid large arm movements.

Phone call:
- Character raises the phone to the ear.
- Head tilts slightly toward the phone.
- Free arm relaxes or makes small conversational gestures.
- During speaking, animate the mouth with subtle open/closed shapes.
- During listening, mouth returns to a resting pose.
- Do not keep the mouth moving continuously when the player is silent.

===============================================================================
9. SITTING, CHAIRS AND SOFAS
===============================================================================

9.1 Approach and align
- Character approaches the furniture's designated interaction point.
- Character stops at the correct distance.
- Character faces the seat.
- Character aligns the ground anchor to the seat's interaction anchor.

9.2 Sit down
1. Character turns to the required sitting direction.
2. Feet move into a stable position near the seat.
3. Knees bend.
4. Hips move backward and downward.
5. Torso leans forward slightly to balance.
6. Character lowers onto the seat.
7. Torso straightens into a seated posture.
8. Feet settle in front of the seat.

9.3 Seated idle
- Hips remain fixed to the seat anchor.
- Torso has subtle breathing movement.
- Head may blink or glance.
- Feet remain stable unless a separate leg-swing action is used.
- Do not let the character float above or sink into the furniture.

9.4 Stand up
1. Torso leans forward.
2. Feet plant beneath the body.
3. Hips lift from the seat.
4. Knees and hips extend.
5. Torso straightens.
6. Character returns to standing idle at the correct ground position.

9.5 Seated activities
Create compatible seated poses for:
- Reading.
- Using a phone.
- Talking.
- Watching television.
- Playing a handheld game.
- Eating or drinking.

Do not reuse the standing version of an action while the character is seated.
The seated pose must be designed around the furniture anchor.

===============================================================================
10. READING AND BOOKSHELF INTERACTION
===============================================================================

10.1 Select a book
- Character must be near the bookshelf or inside the library interaction area.
- The read action must not trigger from anywhere in the map.
- On interaction, open the bookshelf selection UI.
- Character remains in an appropriate idle/interaction pose while the UI is open.
- Once a book is selected, close the bookshelf selection UI and begin the
  reading action.

10.2 Take a book from a shelf
1. Character faces the bookshelf.
2. Head and eyes look toward the selected book.
3. One arm reaches toward the book's shelf position.
4. Hand contacts the book.
5. Book moves outward with the hand.
6. Arm bends and brings the book toward the torso.

10.3 Open the book
- Hold the book with both hands, or one hand supporting and one opening it.
- Book cover rotates open around its spine.
- Pages must remain aligned with the book.
- Do not make the book appear as a flat floating rectangle.

10.4 Read while standing or sitting
- Head tilts down toward the open pages.
- Both hands support the book.
- Elbows remain naturally bent.
- Use a small page or hand adjustment occasionally.
- The book remains in a consistent position relative to the torso.

10.5 Turn a page
1. One hand supports the book.
2. The other hand moves to the page corner.
3. Fingers pinch or touch the page edge.
4. Page lifts and bends slightly.
5. Page moves across the spine.
6. Page settles on the opposite side.
7. Hand returns to the book-holding pose.

10.6 Close and return the book
- Character closes the book.
- Character lowers it.
- If returning it to a shelf, reach to the correct shelf anchor.
- Hand releases only after the book contacts the shelf.
- Return to idle.

===============================================================================
11. FRIDGE, DRINKS, EATING AND COOKING
===============================================================================

11.1 Open fridge
- Character approaches and faces the fridge.
- One hand reaches for the handle.
- Hand grips the handle.
- Door rotates outward around the correct hinge.
- Character's body remains outside the fridge collision area.

11.2 Retrieve a drink
- Character reaches into the fridge.
- Hand contacts the drink.
- Drink follows the hand out of the fridge.
- Character brings the drink toward the torso.
- Fridge door closes after the hand clears it, unless the design intentionally
  leaves it open.

11.3 Drink
1. Character holds the drink near chest level.
2. Head and arm move together as the drink rises.
3. Drink reaches the mouth.
4. Head tilts slightly backward.
5. Hold briefly.
6. Drink lowers.
7. Head returns upright.
8. Character returns to idle while still holding the drink, or puts it down.

11.4 Eat
- Food must remain attached to a plate, utensil, or hand as appropriate.
- Hand or utensil moves from the food toward the mouth.
- Head makes a small eating motion.
- Hand returns to the plate or resting position.
- Avoid making the food disappear abruptly unless a deliberate bite-state
  update is used.

11.5 Cook
- Character stands at the correct counter or stove anchor.
- Hands perform small preparation or stirring motions.
- Utensils remain aligned with the hand and cooking surface.
- Any food or cookware must use stable object anchors.
- Cooking effects, steam, and food state should be separate visual layers.

===============================================================================
12. CLEANING AND HOUSEHOLD ACTIONS
===============================================================================

12.1 Sweep
- Character holds a broom with both hands.
- Upper hand stabilizes the handle; lower hand guides it.
- Torso leans slightly forward.
- Broom head contacts the floor.
- Arms push the broom forward, then pull it back.
- Feet may make small repositioning steps, but the character must not slide.
- Use a repeating sweep cycle with clear floor contact.

12.2 Wipe a surface
- Character faces the surface.
- One hand holds a cloth.
- Arm reaches forward.
- Hand moves in short horizontal or circular wiping strokes.
- Torso follows slightly.
- Keep the hand aligned to the surface plane.

12.3 Water plants
- Character holds a watering can.
- Arm lifts and tilts the can.
- Water stream begins only when the spout points toward the plant.
- Character returns the can upright.
- Water effect is a separate particle or overlay, not painted permanently into
  the character sprite.

===============================================================================
13. ENTERTAINMENT AND GAMES
===============================================================================

13.1 Game controller
- Character holds controller with both hands.
- Elbows bend and stay near the torso.
- Thumbs make small button/joystick motions.
- Head and eyes face the screen.
- Use seated and standing variants only where needed.

13.2 Board game
- Character faces the table.
- Hands rest near the table edge.
- One hand reaches to move a piece or card.
- Hand releases only when the piece reaches its board anchor.
- Other hand remains stable.

13.3 Cards
- One hand supports the cards.
- Other hand draws or places one card.
- Card orientation and position must remain consistent.
- Do not let cards merge with the hands.

13.4 Dice
- Hand picks up dice.
- Hand makes a short shake motion.
- Hand releases dice above the table.
- Dice roll animation is a separate object animation.
- Character's hand must not remain attached after release.

13.5 Watching TV
- Character sits facing the television.
- Head and torso face the screen.
- Use occasional blinks, small posture shifts, or reactions.
- Do not continuously bob or wave.

===============================================================================
14. SLEEPING AND WAKING
===============================================================================

14.1 Get into bed
1. Character approaches the bed interaction point.
2. Character faces the correct side of the bed.
3. Character turns and aligns with the bed.
4. Character sits on the mattress edge.
5. Legs move onto the bed.
6. Torso lowers onto the pillow.
7. Character transitions into a lying pose.
8. Blanket is layered over the body as a separate object layer.

14.2 Sleeping
- Use a stable lying pose.
- Head rests on the pillow.
- Body remains aligned with the mattress.
- Use very subtle breathing.
- Optional small sleep symbols may be separate effects.
- Do not use the standing idle animation while the character is in bed.

14.3 Waking
1. Breathing loop slows or stops.
2. Head lifts slightly.
3. Upper torso rises.
4. Character sits up.
5. Legs move toward the side of the bed.
6. Feet reach the floor.
7. Character stands and returns to idle.

===============================================================================
15. PET INTERACTION — LUCY THE CAT
===============================================================================

Lucy is a cat. All pet interaction poses and animations must be cat-appropriate.

15.1 Pet Lucy
- Character approaches Lucy and stops within the pet interaction range.
- Character turns toward Lucy.
- Knees bend or torso leans down to reach the cat's height.
- One hand extends slowly toward Lucy.
- Hand makes gentle contact with the cat's head or back.
- Arm moves in a short, gentle stroking motion.
- Lucy may blink, move her tail, lean into the hand, or change posture.
- Character returns upright after the interaction.

15.2 Pick up Lucy
- Only implement if the game supports Lucy being carried.
- Character bends and places both hands under the cat's body.
- Hands must support the chest and hindquarters.
- Character lifts Lucy close to the torso.
- Lucy's body must remain supported and must not hang unnaturally.
- Use a separate cat-carry pose and correct depth layering.

15.3 Cat idle and reactions
- Lucy may blink, flick her ears, move her tail, groom, sit, lie down, or walk.
- Keep cat movement anatomically feline.
- Do not give Lucy dog-like poses or behaviors.

===============================================================================
16. PAIRED INTERACTIONS — AJ AND PATRICIA
===============================================================================

Paired actions must use a shared interaction anchor and coordinated timing.
Both characters must enter compatible poses. Do not animate one character
independently in a way that causes their hands, faces, or bodies to miss.

16.1 Approach and align
1. Both characters move toward a shared interaction point.
2. Both stop at their assigned offsets.
3. Both face each other or the intended direction.
4. Confirm the distance and facing direction before starting the action.
5. Start both animations on the same synchronized action event.

16.2 Hug
Start:
- Characters face each other.
- Both take a small step closer.
- Arms begin opening.

Contact:
- Both arms wrap around the other character's upper back or torso.
- Hands rest on the partner's back or shoulder area.
- Bodies move close without visibly intersecting.
- Heads may tilt slightly toward each other.

Hold:
- Maintain the embrace.
- Add subtle breathing or a small gentle sway.

Release:
- Arms loosen and lower.
- Characters step apart slightly.
- Return to idle facing each other.

16.3 Kiss
- Characters approach and face each other.
- Both heads tilt slightly in complementary directions.
- Bodies move close enough for the faces to meet without clipping.
- Hold the contact pose briefly.
- Separate gently and return to a relaxed pose.
- Use the correct head/face overlap based on facing direction.
- Do not make the heads merge or the characters overlap unnaturally.

16.4 Hold hands
- Characters stand side by side or face each other as designed.
- Move the correct arms toward the shared midpoint.
- Hands meet and remain connected.
- Maintain the connection while walking only if a separate paired-walk system
  is implemented.
- When releasing, separate hands before returning arms to idle.

16.5 Cuddle
- Both characters sit or stand at compatible positions.
- One character leans gently toward the other.
- The other character's arm wraps around the partner.
- Keep both characters' silhouettes readable.
- Use furniture anchors if cuddling on a sofa or bed.

16.6 Dance together
- Both characters share a center point and coordinated rhythm.
- Start with a facing or side-by-side pose.
- Use synchronized small side steps and gentle arm positions.
- Keep their distance stable.
- Do not allow independent movement inputs to pull them apart while the paired
  action is active.
- End with a coordinated release and return to idle.

16.7 Paired wave, high-five and hand gesture
- Align both characters at the correct distance.
- Raise the correct arms.
- High-five hands must meet at the same spatial point and same frame.
- Contact should be visible for at least one readable frame.
- Separate hands after contact.
- Return both characters to idle.

===============================================================================
17. FRAME COUNTS, TIMING AND ANIMATION QUALITY
===============================================================================

Use these as starting ranges, then tune at the actual game frame rate and
sprite scale:

- Idle breathing: 4–8 frames, slow loop.
- Walk: 8 frames per direction as the default cycle.
- Wave: 6–10 frames.
- Clap: 6–10 frames per short sequence.
- Cheer: 8–12 frames.
- Dance: 8–16 frames per loop, depending on complexity.
- Laugh: 6–10 frames.
- Cry: 6–10 frames.
- Thinking/confused/shrug: 4–8 frames plus a hold.
- Sit down: 6–10 frames.
- Stand up: 6–10 frames.
- Pick up/put down: 8–12 frames.
- Drink: 8–12 frames.
- Page turn: 6–10 frames.
- Hug: 8–12 frames including approach, contact, hold and release.
- Kiss: 6–10 frames including approach, contact and release.

Timing principles:
- Use slower timing for emotional holds and idle movement.
- Use faster timing for short hand gestures, but preserve readability.
- Avoid making every action use the same frame count or speed.
- Do not make the animation so fast that key poses cannot be recognized.
- Avoid unnecessary frames that create jitter or inconsistent silhouettes.
- Use easing or carefully designed frame spacing for starts and stops.

===============================================================================
18. SPRITE SHEET AND ASSET ORGANIZATION
===============================================================================

Generate assets in clearly labeled, consistent sprite sheets.

Recommended naming:
- aj_idle_front
- aj_idle_back
- aj_idle_left
- aj_idle_right
- patricia_idle_front
- patricia_idle_back
- patricia_idle_left
- patricia_idle_right
- aj_walk_front
- aj_walk_back
- aj_walk_left
- aj_walk_right
- patricia_walk_front
- patricia_walk_back
- patricia_walk_left
- patricia_walk_right
- character_wave_[direction]
- character_dance_[direction]
- character_sit_[direction]
- character_read_[direction]
- character_phone_[direction]
- character_hug_[role]_[direction]
- character_kiss_[role]_[direction]

Sheet rules:
- Every frame in a sheet must use the same cell width and height.
- Every frame must be aligned to the same baseline or anchor.
- Use consistent padding and transparent margins.
- Do not allow a character to be clipped by a cell boundary.
- Do not include labels, frame numbers, grid lines, or decorative backgrounds
  inside production sprite sheets.
- Keep frame order consistent and documented.
- Include a metadata manifest describing frame dimensions, frame count,
  frame rate, anchor position, direction, and action name.
- If the existing avatar size needs adjustment to support a better animation,
  inspect the current in-game rendered size first. Change the source dimensions
  only when necessary, and verify all existing scenes, collision boxes,
  clothing, furniture, and interaction offsets afterward.

Clothing and accessories:
- Clothing must follow the same body pose and frame progression as the base
  character.
- Do not stretch a static clothing image over a moving body.
- For complex poses, create pose-compatible clothing frames or modular layers.
- Accessories must remain attached to the correct body part.
- Hair and clothing must not change design between directions or frames.
- Ensure every clothing asset fits the actual avatar scale.

===============================================================================
19. RENDERING LAYERS AND DEPTH
===============================================================================

Use consistent layer ordering. A practical default is:
1. Ground shadow.
2. Rear objects and furniture.
3. Character rear hair or back accessories, when applicable.
4. Character body and clothing.
5. Held objects, placed according to hand/torso depth.
6. Front hair, face details, and front accessories.
7. Foreground furniture or scene elements that should occlude the character.
8. Temporary effects such as hearts, water, sleep symbols, or sparkles.

Do not force every object into one fixed layer if its depth changes with
direction or position. Use the game's depth-sorting rules and explicit
attachment points for held objects.

===============================================================================
20. TECHNICAL RECOMMENDATIONS — PHASER / TYPESCRIPT
===============================================================================

The following recommendations are implementation guidance. Adapt names and
interfaces to the existing project rather than replacing working systems without
inspection.

20.1 Use an animation state machine
Do not control animation by scattered booleans such as isWalking, isReading,
isSitting, isDancing, and isHugging without a clear priority system.

Use a single authoritative action state, for example:
- idle
- walk
- wave
- dance
- sitDown
- seatedIdle
- standUp
- read
- usePhone
- pickUp
- carry
- putDown
- drink
- sleep
- hug
- kiss
- holdHands
- petCat

Keep facing direction as a separate state:
- front
- back
- left
- right

Keep movement intent separate from the current visual animation where needed.
For example, the character can have a desired destination while the current
state is still a sit-down transition.

20.2 Define action metadata
Each action should declare:
- animation key
- frame rate
- loop setting
- duration or completion rule
- whether movement is locked
- whether the action can be interrupted
- whether an object is attached
- whether the action is paired
- transition animation or return state

20.3 Use named animation keys
Use a predictable key format:
character_action_direction

Examples:
aj_walk_front
patricia_idle_right
aj_wave_left
patricia_read_back

For paired actions, include the role:
aj_hug_left_partner
patricia_hug_right_partner

20.4 Use anchors, not guessed offsets
Define named anchors for:
- ground / feet
- hand left
- hand right
- head
- seat
- book
- phone
- held object
- paired interaction center
- pet interaction point

Furniture and props should expose interaction anchors. Character code should
align to those anchors rather than using arbitrary pixel offsets scattered
throughout the codebase.

20.5 Use action transitions
Never switch directly from any arbitrary frame to an unrelated action frame.
Use transition rules:
- walk -> idle: finish or blend to a planted-foot pose.
- idle -> walk: start from a stable contact pose.
- idle -> sitDown -> seatedIdle.
- seatedIdle -> standUp -> idle.
- idle -> pickUp -> carry.
- carry -> putDown -> idle.
- idle -> paired approach -> paired contact -> paired release -> idle.

If the game uses discrete sprite frames rather than skeletal blending, create
specific transition frames where the pose difference is large.

20.6 Separate animation from gameplay logic
The animation system should display the state selected by gameplay logic.
The animation should not independently decide that the character has reached
a chair, bookcase, fridge, or partner. Interaction logic should validate range,
availability, and anchor alignment first.

20.7 Object attachment
Held objects should be rendered from named attachment points or offsets
defined per action and direction. Do not hard-code one universal hand offset
for every direction and object.
Use separate object animation/state for:
- fridge door
- book opening
- page turning
- drink tilt
- broom movement
- watering can and water stream
- cards and dice
- blanket
- pet movement

20.8 Example TypeScript data model

\`\`\`tsx
type Facing = "front" | "back" | "left" | "right";

type CharacterAction =
  | "idle"
  | "walk"
  | "wave"
  | "dance"
  | "sitDown"
  | "seatedIdle"
  | "standUp"
  | "read"
  | "usePhone"
  | "pickUp"
  | "carry"
  | "putDown"
  | "drink"
  | "sleep"
  | "hug"
  | "kiss"
  | "holdHands"
  | "petCat";

type ActionDefinition = {
  key: string;
  frameRate: number;
  repeat: number; // -1 for looping; 0 for play once
  lockMovement: boolean;
  interruptible: boolean;
  paired: boolean;
  returnTo: CharacterAction;
};

type CharacterVisualState = {
  characterId: "aj" | "patricia";
  action: CharacterAction;
  facing: Facing;
  isSpeaking: boolean;
  heldObjectId?: string;
  pairedActionId?: string;
};
\`\`\`

20.9 Example animation key resolver

\`\`\`tsx
function getAnimationKey(
  characterId: "aj" | "patricia",
  action: CharacterAction,
  facing: Facing
): string {
  return \`\${characterId}_\${action}_\${facing}\`;
}
\`\`\`

20.10 Phaser integration guidance
- Register animations once when the scene or animation manager initializes.
- Do not recreate animation definitions every update tick.
- Use animation completion events for non-looping actions.
- On completion, verify the character is still in the same action before
  changing its state. This prevents an old completion callback from overriding
  a newer action.
- Use a single function to enter an action and a single function to resolve
  its animation key.
- Stop or replace the previous animation deliberately.
- Avoid creating a new sprite every time the player changes action.
- Keep the sprite instance stable and update its animation, position, depth,
  and attachments.
- Ensure the collision body remains tied to the ground anchor, not the visible
  top of the sprite.

20.11 Example safe action completion pattern

\`\`\`tsx
function finishAction(
  currentAction: CharacterAction,
  expectedAction: CharacterAction,
  setAction: (next: CharacterAction) => void
) {
  if (currentAction !== expectedAction) return;
  setAction("idle");
}
\`\`\`

Adapt this to the project's actual state management. Do not introduce duplicate
sources of truth between React state, Phaser state, and multiplayer state.

===============================================================================
21. MULTIPLAYER SYNCHRONIZATION
===============================================================================

AJ and Patricia must see the same action and facing direction at approximately
the same time.

Synchronize action intent and relevant state, not every rendered animation
frame. Recommended network state:
- character ID
- action name
- facing direction
- action start timestamp or shared sequence ID
- movement target or velocity, as appropriate
- held object ID
- paired interaction ID and role
- speaking state, if voice-call mouth animation is synchronized

Rules:
- Use a shared action start time or sequence identifier for paired actions.
- Both clients should derive the animation frame from the same action start
  timestamp where practical.
- Do not send a network packet for every sprite frame.
- Use interpolation for movement and discrete events for action transitions.
- Prevent a stale network update from restarting an older action.
- Validate paired interaction distance and availability before beginning.
- If a player disconnects during a paired action, use a safe cancellation
  transition and return the remaining character to idle.
- Keep local prediction responsive, but reconcile with authoritative state.
- Do not let a local animation completion override a newer synchronized action.

Voice-call mouth movement:
- When AJ or Patricia speaks, animate only that speaker's mouth.
- When speaking stops, return the mouth to the resting pose.
- If reliable voice activity detection is available, use it to drive the
  speaking flag. Otherwise use a manually controlled speaking state.
- Do not synchronize raw audio through the character animation system.
- Avoid sending mouth-frame packets continuously; synchronize speaking state
  or use local voice activity detection where appropriate.

===============================================================================
22. COMMON GENERATION AND IMPLEMENTATION ERRORS TO AVOID
===============================================================================

Reject or correct assets where:
- The character's proportions change between frames.
- Feet slide during walking.
- Arms detach from shoulders or hands detach from wrists.
- Hands do not touch the object they are supposed to hold.
- The character changes facing direction unexpectedly.
- A front sprite is rotated or mirrored to fake a different view.
- The character floats, sinks into furniture, or clips through a prop.
- A book, phone, cup, broom, controller, or other prop changes size between
  frames without an intentional perspective change.
- The object disappears before being put down.
- Paired characters miss each other's hands or bodies.
- A hug, kiss, or high-five has no visible contact pose.
- A seated action uses a standing body pose.
- A sleeping character uses a standing idle animation.
- Clothing and hair do not follow the body's pose.
- A sprite sheet has inconsistent cell sizes or baselines.
- The animation is too fast to read at normal game scale.
- Music automatically forces dancing.
- Lucy is drawn or animated with dog-like anatomy or behavior.
- A non-looping action gets stuck because its completion event is missing.
- An old completion event overrides a newer action.
- Network updates cause the animation to restart or flicker repeatedly.

===============================================================================
23. RECOMMENDED PRODUCTION WORKFLOW
===============================================================================

Do not generate every possible animation and prop in one unreviewed batch.
Use staged production and validate each stage before moving forward.

Stage 1 — Character model sheet
- Finalize AJ and Patricia proportions.
- Create front, back, left, and right base poses.
- Confirm hairstyle, clothing, accessories, palette, and ground anchor.
- Test at actual in-game size.

Stage 2 — Core movement
- Create four-direction idle and walking.
- Validate feet, arm swing, baseline, frame alignment, and transitions.
- Integrate with Phaser and test collision/depth behavior.

Stage 3 — Basic emotes
- Wave, clap, cheer, dance, laugh, cry, surprised, confused, thinking,
  shrug, nod, head shake, stretch, yawn, blow kiss, and heart gesture.
- Validate all four directions where the action is visually meaningful.
- Add a sensible fallback direction only when a full directional version is
  genuinely unnecessary, and document that limitation.

Stage 4 — Furniture and object interactions
- Sit, stand, read, phone, pick up, carry, put down, drink, clean, cook,
  and entertainment actions.
- Build and validate prop anchors before polishing the character frames.

Stage 5 — Pets and paired interactions
- Pet Lucy and any supported cat interactions.
- Hug, kiss, hold hands, cuddle, paired dance, high-five.
- Validate paired offsets and synchronized contact frames.

Stage 6 — Multiplayer and voice behavior
- Synchronize action state and start time.
- Test latency, cancellation, disconnects, and stale events.
- Test mouth movement while either player speaks.

Stage 7 — Polish and regression testing
- Review every animation at native size and at normal gameplay zoom.
- Test all directions.
- Test transitions between every common action.
- Test clothing and accessories.
- Test object attachment and furniture alignment.
- Test multiplayer synchronization.
- Fix visual defects before expanding the action library.

===============================================================================
24. TECHNICAL RECOMMENDATIONS — PRIORITY ORDER
===============================================================================

The following recommendations are important for keeping the project manageable,
especially when asset generation and storage budgets are limited.

PRIORITY 1 — Build a small, reliable animation foundation first
- Finish the base avatar proportions and four-direction idle/walk before
  generating dozens of complex actions.
- Use a shared animation schema for AJ and Patricia.
- Reuse the same timing, naming, anchor, and validation conventions.
- Do not create duplicate sprite sheets when a reusable animation can be
  shared safely.

PRIORITY 2 — Prefer modular assets, but do not force modularity where it harms
the pose
- Keep base body, hair, clothing, and accessories modular when their shapes
  remain compatible.
- For actions with major body deformation, generate pose-specific clothing
  frames rather than stretching static clothing layers.
- Use separate prop sprites and effects where possible.
- Do not split a sprite into so many layers that alignment becomes fragile.

PRIORITY 3 — Use four-direction coverage selectively but consistently
- Idle and walking should have all four directions.
- Common actions should have the directions in which players can realistically
  trigger them.
- For a highly directional interaction, such as reading a bookshelf, create
  the required facing pose for that object rather than generating unnecessary
  variants.
- Never use a wrong-facing animation merely to fill a missing direction.

PRIORITY 4 — Use shared interaction anchors
- Define anchors for chairs, sofas, beds, bookshelves, fridge doors, tables,
  and pet interactions.
- Store these anchors with the furniture/prop definitions.
- Align the character to anchors before starting the action.
- This is more reliable than repeatedly adjusting hard-coded offsets.

PRIORITY 5 — Keep animation and object state separate
- Character animation controls body pose.
- Prop animation controls the object's movement and state.
- Interaction logic controls when the action can start and where it occurs.
- Multiplayer state controls which action both players should see.
- Keep these responsibilities separate to reduce bugs.

PRIORITY 6 — Use event-driven action transitions
- Trigger actions from explicit interaction events.
- Use animation completion events for one-shot actions.
- Use stable action IDs or sequence IDs to reject stale completion events.
- Keep idle and walking as the reliable fallback states.

PRIORITY 7 — Optimize for limited storage and performance
- Avoid exporting multiple identical sheets at different resolutions.
- Use the actual target sprite dimensions; do not upscale assets unnecessarily.
- Reuse common effects such as hearts, sparkles, water, and sleep symbols.
- Use texture atlases or sprite sheets with consistent dimensions.
- Load only the assets needed for the current scene where practical.
- Compress images without blurring pixel edges.
- Remove obsolete or duplicate assets after verifying no code references them.
- Keep source assets and production exports organized so they can be replaced
  without breaking animation keys.

PRIORITY 8 — Validate before replacing existing assets
- Inspect the current avatar size, animation keys, sprite-sheet dimensions,
  collision body, depth sorting, and furniture anchors before changing them.
- Preserve existing working features.
- Do not rename or delete assets until all code references have been updated.
- After replacement, test the character in the actual game scene, not only in
  a sprite-sheet preview.

===============================================================================
25. ACCEPTANCE CHECKLIST
===============================================================================

An animation is accepted only when:
[ ] Character proportions match the approved base model.
[ ] Pixel style and palette match the existing game.
[ ] The action is recognizable at actual in-game size.
[ ] Start, main pose, hold, recovery, and return states are defined.
[ ] Direction and facing are correct.
[ ] Feet and ground anchor are stable.
[ ] Hands and props maintain correct contact.
[ ] Furniture and interaction anchors align.
[ ] Frame dimensions and baseline are consistent.
[ ] Looping actions loop cleanly.
[ ] One-shot actions finish and return to the correct state.
[ ] The action can be interrupted or cancelled safely where required.
[ ] Paired actions synchronize and make visible contact.
[ ] Multiplayer clients display the same action and direction.
[ ] No stale event can overwrite a newer action.
[ ] The asset has been tested in the real game scene.

FINAL INSTRUCTION:
Prioritize visual correctness, readable poses, stable anchors, and reliable
transitions over the raw number of animations. Generate assets in stages,
inspect them at the actual in-game scale, and integrate each stage before
moving to the next. If an existing implementation already works, extend it
rather than replacing it unnecessarily. Do not claim an action is complete
until its sprite frames, object alignment, transitions, and in-game behavior
have all been verified.
`;

export default CHARACTER_ACTION_ANIMATION_MASTER_PROMPT;
