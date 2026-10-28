# תשעה ירחים: development notes

A Hebrew (RTL), mobile-first pregnancy simulation. The user enters the first day of the last period (or a due date); the app works out the week and shows the baby at that week, with a week-by-week info panel.

## Running

```bash
npm install
npm run dev        # http://localhost:5200 (the "pregnancy-sim" config in .claude/launch.json)
npm run build      # type-check + production build into dist/
```

URL options for development and checks:

| Option | What it does |
|---|---|
| `?week=24.5` | Show this week (skips the date entry) |
| `?view=womb\|belly\|scan` | Start in this view |
| `?look=hd` | Womb view in the "HD live" ultrasound colours |
| `?ui=0` | Canvas only |
| `?stats` | Pixel budget, measured GPU ms per frame and ms between frames (bottom-left) |
| `?manual` | No animation loop. Draw with `__app.render(t, [camX,camY,camZ, tgtX,tgtY,tgtZ])`, measure with `await __app.bench(n)`. Use this in test browsers |

## Performance rules (these matter: an uncapped version froze the whole desktop app)

- `src/gl/Governor.ts` sets the resolution from a **pixel budget** (up to 1.8 M px on desktop, so a large screen reaches native resolution at about 3.5 ms per frame; 320 k on phones) (not the device pixel ratio), caps drawing at **30 fps**, and reads the GPU time of each frame (`EXT_disjoint_timer_query_webgl2`). Over 30 ms it cuts the budget by almost half at once; it grows back slowly when frames take under 5.5 ms. On desktop it settles at about 0.8 ms per frame.
- Shaders compile with `compileAsync` (no page freeze). The early-weeks womb scene (egg, blastocyst) is a separate shader variant (`EARLY`), so neither carries the other's code. The other views are compiled in the background once the first is up.
- Every loop that calls an SDF starts at `ZERO` (a uniform that is always 0), so the compiler keeps it a loop instead of unrolling it. Keep the number of places that call `map()` small: each one inlines the whole fetus.
- Don't use early `return` or `continue` inside `mapFetus` (ANGLE/D3D translation trouble). Bounding-sphere shortcuts must only kick in well outside the sphere (≥ 0.2 units), because soft shadows read small distances as occluders. That was the cause of the banded shadows.
- Rendering pauses behind the date-entry modal. On desktop the canvas doesn't extend under the side panel.

## Code map

| File | Contents |
|---|---|
| `src/data/weeks.ts` | Weekly content (Hebrew): title, baby, mother, tip, size, fruit; routine Israeli tests by week; biometry (BPD/HC/AC/FL); heart rate by week |
| `src/data/fruits.ts` | The size-comparison fruit illustrations (inline SVG) |
| `src/core/pregnancy.ts` | Dates: gestational age with cycle-length correction (Naegele), due date, trimester, storage of the profile |
| `src/gl/FetusRig.ts` | Solves the fetal skeleton for a week (continuous) plus the movement of the moment (kicks, thumb sucking, yawns, startles, breathing, heartbeat), and writes the uniforms. Proportions are in `growth()`: the head radius is a real head/CRL ratio and the head is solved to match; everything is then scaled so the crown-rump length (greatest length of head and trunk) is 1 |
| `src/gl/shaders/fetus.glsl` | The fetus as an SDF skinned over that skeleton (head and face, torso, limbs, hands with fingers, feet), bones for the 2D scan, and skin colour (translucency, vessels, dark eyes early, vernix, hair late) |
| `src/gl/shaders/sac.glsl` | Cord (four quadratic béziers, each with its own bounding sphere), placenta, yolk sac, membranes |
| `src/gl/shaders/womb.frag.glsl` | Inside the womb: ray-marched fetus or, before week 4.2, the egg / fertilisation / blastocyst; natural colour and HD ultrasound looks |
| `src/gl/shaders/mother.frag.glsl` | The belly view: a faceless figurine whose belly is the uterus inflated; the x-ray slider shows the uterus and the fetus inside at real size (head down from about week 32) |
| `src/gl/shaders/us2d.frag.glsl` | Classic 2D B-mode: a fan-shaped slice through the same model with speckle, bone echoes and acoustic shadows; presets for profile, head (BPD) and heart |
| `src/gl/Engine.ts` | Renderer, camera framing for the visible part of the screen, per-view uniforms (sac sizes by week, cord path, mother's belly and arms, scan plane) |
| `src/main.ts` | UI: date entry, week panel, slider, views, heartbeat sound, snapshot, scan overlay |

## Anatomy calibration

Checked against reference 3D renders and Carnegie-stage embryo photos for each age. Things that matter:

- **Embryology ages are two weeks behind pregnancy weeks.** Carnegie stage 23 ("end of week 8" after conception, a mini-human with fingers, toes and knees) is week 10 here.
- **Head size** is a real head-radius / crown-rump ratio (from mean head circumference after week 10), and the head is solved to match. Crown-rump length is the greatest length of head and trunk, so a curled embryo is measured top-of-curve to rump.
- **Head flexion** is added on top of the trunk's curl. Too much makes the embryo's face look down and back, which drags the arms behind the neck.
- **Limb lengths** follow biometry: femur, humerus and foot are each about 0.2 × CRL from week 20.
- **Legs** use explicit hip and knee angles (`hipFlex`, `kneeFlex`) that tighten with age; kicks extend them.
- **Arms** use IK to a point just in front of the cheek or chest, capped at 85% reach so the elbow stays bent.
- **Limbs** blend smoothly into the trunk only at the shoulder and hip. Elsewhere they only touch, otherwise folded thighs melt into the belly.
- **Trunk cross-sections** are wider than deep (`uLat`). The belly bulge is not widened.
- **Girth from week 10 on** is a fraction of the head radius, following real ratios:
  - Abdominal / head circumference goes from 0.8 at week 12 to 1.06 at term.
  - The upper arm is about 0.33 and the thigh about 0.47 of the head radius at term.
  - Embryos keep their own tube-like proportions.
- **The size reference changes with age.** Crown-rump figures after the first trimester are sitting height (spine straight), so from week 10 to 16 the measure blends from the curled greatest length to the straightened length. Matching a curled term baby to 35 cm made its trunk far too long and fat.
- **Head shape:** the lower face is long, with the eyes halfway between crown and chin.
- **Neck:**
  - From week 10 the head joins the trunk with a small blend (`uNeckK`, about 0.17 of the head radius). An embryo gets a broad one, since it has no neck yet.
  - The skull has an occipital bulge that overhangs the nape.
  - The neck is centred under the skull and is about half the head radius thick, so the occiput shows behind it and the jaw in front.
- **Placenta** is up and to the side, so the cord leaves the navel between the knees and loops sideways instead of cutting through the body.
- **Face features** (nose, lips, chin, cheeks) are placed relative to the face's centre and scale with it, and the ear follows the skull surface. Otherwise they float off a small embryo face.
- `?manual` plus `__app.engine.driftOverride = 0` holds the fetus still for side-by-side comparisons.

## Sizes

- The model unit is the crown-rump length (`crlCm(w)` in Engine.ts). Lengths shown in the panel use the usual guide averages (crown-rump to week 19, crown-heel from 20).
- The womb view keeps a wall at least 2.45 units away so the camera always stays inside; the scan uses the real sac / uterine cavity size.

## Known gaps

- Not checked on a real phone; the governor should lower the resolution there.
- The placenta in the womb view is a plain lobed disc.
- The mother figurine is deliberately faceless (a figurine look).
