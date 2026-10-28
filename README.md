# תשעה ירחים

A pregnancy simulation in Hebrew. Enter the first day of your last period (or your due date) and see the week of pregnancy, the due date, and what the baby looks like right now:

- **הבטן** – the mother's belly growing week by week, with an x-ray view of the uterus and the baby inside at real size.
- **ברחם** – inside the womb: a ray-marched 3D model of the egg, embryo and fetus that changes continuously from week 1 to 42, in natural colour or as a warm "HD" 3D ultrasound.
- **אולטרסאונד** – a classic 2D ultrasound slice through the same model (profile, head and heart views).

Each week also shows the baby's size compared to a fruit, what's developing, what's happening to the mother, a tip, and the routine Israeli check-ups for that stage.

The information is general and doesn't replace medical advice.

## Development

```bash
npm install
npm run dev     # http://localhost:5200
npm run build   # type-check + production build into dist/
```

[NOTES.md](NOTES.md) covers the code, the anatomy calibration and the performance rules. Pushing to `main` deploys to GitHub Pages.
