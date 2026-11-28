# חידקי

Three games in Hebrew starring **חידקי**, a good bacterium, and **חיייזר**, a one-eyed creature (in the code and file names he is still called `yotzor`), played in the browser.
The opening screen (`index.html`) lets you choose between **המירוץ של חידקי** (the race), **המסע של חידקי** (the journey) and **חיייזר בחלל** (Hiyyizer in space).

Hidki looks the same in both games. He is drawn in code from the family's sketch (`assets/hidki-drawing.webp`): a small round green body with six bulb-tipped lobes, a dark-ink outline, dot eyes and a half-circle smile. All six lobes spin together as he moves, so he rolls along like a star, while his face stays still. His drawing lives in `js/hidki.js`, shared by both games.

## המירוץ של חידקי (`race.html`)

An endless runner. The character runs by himself; the player only jumps.

- **Choose your character** on the start screen: **חידקי** or **חיייזר**. The choice is remembered, and the end screen has a button to switch.
- **חיייזר** is drawn in code from the family's second sketch (`assets/yotzor-drawing.jpg`): an oval head with one big eye, a big smile, a curl of hair and an antenna with a ball, an oval body with two dots and a belly button, and stick arms and legs with round hands and feet. He is light blue with the same ink outline as Hidki. His arms and legs swing as he runs and his antenna bounces; his face stays the same. He uses the same rocket, cape and shield as Hidki.

- **Jump:** Space, the up arrow, or a tap on the screen. Hold for a higher jump; press again in the air for a double jump.
- **Obstacles:** sugar cubes, lollipops, soda cans, donuts and antibiotic capsules.
- **Viruses** (smiling) come in lines, arcs and singles. Each is worth 10 points; golden ones are worth 50.
- **Prizes** come in a fixed order, then repeat:
  - **Peanut with a rocket:** 7 seconds of flight. Hold to climb, let go to glide. Obstacles bounce off him and viruses fill the sky.
  - **Magic cape:** 10 seconds in outer space. He wears a cape and holds a wand. Jumps are floaty, the wand turns obstacles into stars, and nearby viruses are pulled in.
  - **Yogurt:** a bubble shield that knocks away the next obstacle.
- **Difficulty follows distance:** the start is easy, then speed and the number of obstacles climb quickly. By 1000 m it is quite hard (more than twice the starting speed, tight gaps, taller sugar-cube stacks, and pairs of obstacles cleared with one long jump), and it keeps getting a little harder up to 2000 m. The tuning values (`HARD_METERS`, `SPEED_AT_HARD`, `SPEED_MAX`) are at the top of `js/race.js`.
- **3 hearts**; areas change every 500 m; the best score is saved in the browser.

## המסע של חידקי (`journey.html`)

A side-scrolling platformer in 5 stages, each about 2–3 minutes long and ending with a boss.

- **Controls:** left/right arrows to walk (Hidki can walk back to the left edge of the screen), up arrow to jump (hold for higher), **Space** to throw a protein net. On phones, on-screen buttons appear.
- **Energy** drains all the time and refills when Hidki eats viruses. If it runs out, he is out.
- **Hazards:** water pits and spikes to jump over, and bacteria coming at him. The bacteria are rods that crawl, ball clusters that hop, corkscrews that fly, and slime spitters that take two nets. One protein net stops most of them.
- **Platforms:** floating membrane pads, and red blood cells that slide across water or bob up and down. Hidki rides along on them.
- **Checkpoints:** flags at a third and two-thirds of each stage and right before the boss. After falling, Hidki restarts at the last flag.
- **3 strikes** and the game is over (lives carry over between stages).
- **Stages and bosses:**
  1. הפה: סטרפטו הרגזן, a wiggling chain of balls
  2. הקיבה: הליקו החומצי, a flying corkscrew
  3. המעי הדק: סלמונלה המהירה, a fast rod covered in flagella
  4. זרם הדם: סטפי הענק, a giant ball cluster (lots of blood-cell platforms in this stage)
  5. המעי הגס: המלך קלוסטרי, a big rod with a crown
- Bosses walk, jump and spit slime. Nets can knock slime out of the air. Viruses fall from above during boss fights so energy doesn't run out.
- Each stage is generated from a fixed seed, so it is the same every time it is played. Score = viruses × 10 + bacteria × 50 + boss × 1000; the best score is saved in the browser.

## חיייזר בחלל (`space.html`)

A space shooter. חיייזר flies with a jet flame under his feet while stars, nebulas and planets drift by.

- **Controls:** arrows fly in every direction; **Space** shoots red plasma upward (hold for steady fire). On phones, drag a finger anywhere to fly; plasma fires automatically while the finger is down.
- **Strength** drains all the time. **Chicken** drumsticks float down and refill it; every sixth one is golden and gives double plasma for 8 seconds. If strength runs out he loses a heart.
- **Evil aliens** come down from above: flying saucers that sway, purple three-eyed squids (2 hits), red horned divers that aim and then dive, and orange crabs with eye stalks that hover and shoot green slime (3 hits). Plasma can knock their slime out of the air.
- **Waves** get harder every 30 seconds. Every fifth wave is the **mothership** (חללית האם), which fires spreads of slime and sends divers; it has a health bar.
- **3 hearts.** Touching an alien, its slime or the mothership costs a heart. Score = aliens shot (10–30 each, 500 for the mothership) plus 5 per chicken; the best score is saved in the browser.

## Running it

Open `index.html` in a browser. No build step and no dependencies (fonts load from Google Fonts).

## Files

- `index.html`: the opening menu
- `race.html`, `js/race.js`: the race
- `journey.html`, `js/journey.js`: the journey (stage list and tuning values are at the top of the file)
- `js/hidki.js`: Hidki's shape and face (lobe directions and lengths are in `LOBE_DIRS` and `LOBE_LENS`)
- `space.html`, `js/space.js`: חיייזר בחלל (tuning values at the top of the file)
- `js/yotzor.js`: חיייזר's shape, colours and running animation (used in the race and in space)
- `css/style.css`: styles for all pages
- `assets/hidki-drawing.webp`, `assets/yotzor-drawing.jpg`: the original drawings
