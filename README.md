# ColonyAI

A minimal, phone-first web app to measure fungal colony growth from a photo of a Petri
dish, a sibling of SeverityAI.

1. **Plate:** choose the plate diameter (60 or 90 mm, or type another; 90 mm by default)
   and mark the plate, in one of three ways (Background is the default for your own photos):
   - **Tap the edge:** tap 3 or more points on the plate edge; a circle is fitted by least
     squares. Use the edge whose diameter you entered (outer edge for the nominal plate
     size, inner edge for the agar area).
   - **Background:** photograph the plate on a plain cloth of a contrasting color (blue
     works well) and tap the cloth. Pixels close to the tapped color and connected to the
     tap are background (tap more spots if the light is uneven; the slider sets the color
     threshold, starting from an automatic Otsu value). The plate is the largest round
     object left, and the circle is fitted by least squares to its outer boundary only (the
     farthest point in each of 360 directions, with points off the circle, such as a
     shadow, dropped). This also works with clear agar, where the cloth shows through the
     plate: only the plate wall needs to stand out.
   - **AI (tap the plate):** a Segment Anything model (SlimSAM, `Xenova/slimsam-77-uniform`,
     through Transformers.js 3.8.1) selects the plate; its area gives the circle.
2. **Colony:** tap the colony and slide the threshold until the pink covers it (color
   distance in CIELAB, lightness weighted half; the first tap starts from an automatic
   Otsu threshold), or tap it in AI mode. Holes inside the colony are filled and nothing
   outside the plate counts. Use **Outline colony** to check the edge.

Results:

- mm per pixel = plate diameter (mm) ÷ fitted plate diameter (px)
- colony area (mm²) = colony pixels × (mm per pixel)²
- percentage of the plate = colony area ÷ plate area (π × (diameter/2)²)
- equivalent diameter (mm) = 2 × √(colony area ÷ π)

Photos should be taken from directly above the plate; at an angle the plate becomes an
ellipse and the scale is wrong.

Everything runs in the browser: images are never uploaded anywhere. The AI model (tens of
MB) downloads from Hugging Face on first use, starting in the background while the splash
screen is shown. Saved measurements stay in the browser and can be copied as CSV (sample,
plate_mm, plate_diam_px, colony_px, colony_mm2, plate_pct, eq_diam_mm, plate_method,
colony_method, colony_threshold, time).

The app is a single file, `index.html`, and can be served by any static host (Netlify,
GitHub Pages).

Plant Disease Laboratory IDATA/UFV
