# ColonyAI

A minimal, phone-first web app to measure fungal colony growth from a photo of a Petri
dish, a sibling of SeverityAI. In English and Portuguese (it follows the browser's
language; the PT/EN button switches).

1. **Plate:** enter the plate diameter (90 mm by default) and mark the plate, in one of
   two ways:
   - **Tap the edge:** tap 3 or more points on the plate edge; a circle is fitted by least
     squares. Use the edge whose diameter you entered (outer edge for the nominal plate
     size, inner edge for the agar area).
   - **AI (tap the plate):** a Segment Anything model (SlimSAM, `Xenova/slimsam-77-uniform`,
     through Transformers.js 3.8.1) selects the plate; its area gives the circle.

   For a photo taken a little off vertical, tick **More → Tilted photo** and tap 5 or more
   points all around the edge: an ellipse is fitted instead (from the AI mask, from its
   second moments), and every measurement is corrected back to a round plate.
2. **Colony:** tap the colony and slide the threshold until the pink covers it (color
   distance in CIELAB, lightness weighted half; the first tap starts from an automatic
   Otsu threshold), or tap it in AI mode. Holes inside the colony are filled and nothing
   outside the plate counts. Use **Outline colony** to check the edge.

   **+ Colony** saves the colony and starts another on the same plate (for dual cultures
   or several colonies per plate): colonies already measured are shown in blue and are
   left out of the next selection.

**Sample details** (sample, isolate, treatment, replicate, day, mycelial plug diameter) are
saved with each measurement; all but the sample name carry over to the next photo.

Results:

- mm² per pixel = plate area (π × (diameter/2)²) ÷ fitted plate area in pixels (π × a × b)
- colony area (mm²) = colony pixels × mm² per pixel
- percentage of the plate = colony area ÷ plate area
- equivalent diameter (mm) = 2 × √(colony area ÷ π)
- two perpendicular diameters (mm): the colony's extent along its long axis and across it
  (principal axes of the colony pixels), on the plate corrected to a circle
- net diameter = mean of the two perpendicular diameters − plug diameter

**Growth and inhibition** (in the Saved list) groups the measurements by isolate and treatment:

- mycelial growth rate (mm/day) = slope of the least-squares line of net diameter against day
- PIC (%) = (Ø control − Ø treatment) ÷ Ø control × 100, against the control of the same
  isolate on the same day. The control is the treatment named in the Control box, or one
  named control, controle, testemunha, ctrl or check.

Photos should be taken from directly above the plate; the tilted-photo correction handles a
small angle, not a strong one.

Everything runs in the browser: images are never uploaded anywhere. The AI model (tens of
MB) downloads from Hugging Face on first use, starting in the background while the splash
screen is shown. Saved measurements stay in the browser and can be copied or downloaded as
CSV (sample, isolate, treatment, rep, day, colony, plate_mm, plate_diam_px, plate_aspect,
colony_px, colony_mm2, plate_pct, eq_diam_mm, diam1_mm, diam2_mm, mean_diam_mm, plug_mm,
net_diam_mm, plate_method, colony_method, colony_threshold, time); the summary downloads as
its own CSV. **More → Download image with outline** saves the photo with the plate and
colony outlines and a caption, as a record of each measurement.

The app can be installed from the browser (Add to Home screen, or More → Install app) and
then works offline; the AI needs internet the first time it loads.

The app is `index.html` plus the files for installing it (`manifest.webmanifest`, `sw.js`,
icons), and can be served by any static host (Netlify, GitHub Pages). `_headers` sets the
Netlify headers.

## Tests

```
npm install
npx playwright install chromium
npm test
```

The tests open the app in a headless browser, with no network, and check the circle and
ellipse fits, the tilted-photo correction, the perpendicular diameters, the growth rate and
PIC, the CSV, multiple colonies and the language switch. They run on every push (GitHub
Actions).

Plant Disease Laboratory IDATA/UFV
