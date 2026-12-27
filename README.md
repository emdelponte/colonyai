# ColonyAI

A minimal, phone-first web app to measure fungal colony growth from a photo of a Petri
dish, a sibling of SeverityAI.

The app opens empty, with a short guide (photograph one plate from above on a plain
contrasting background, mark the plate, tap the colony) and a **See an example** link that
loads a real plate photo, unmarked, to practise on.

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

**EC50 session** (tab at the top): enter the laboratory, rater and pathogen (kept for the
next session, so multi-lab CSVs can be merged), the isolate, the doses (with 0, the control), the
unit, replicates per dose, the response (diameter or area) and the plug diameter, then
photograph each dose and its replicates in sequence. Each Save goes to the current dose and
replicate and the app moves to the next; **No growth** records a plate with nothing beyond the
plug; tapping a cell retakes that plate. The response is the colony's equivalent diameter
minus the plug (or its area minus the plug area). Per dose: mean, SD, growth relative to dose
0 and PIC. EC50: log-logistic curve, rg = 1 / (1 + (dose / EC50)^slope) with the upper limit at
the control mean, started from the linearized fit and refined by least squares on every
replicate above dose 0; an EC50 outside the doses tested is flagged as extrapolated. Sessions
stay in the browser; each downloads as a CSV (plates, dose summary, time, EC50).

**Stopwatch:** every saved plate records the seconds from the photo arriving (taken or
uploaded) to Save (`seconds` column in both CSVs); a session also shows its total and mean
time per plate. Useful to compare with manual measurement.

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
colony_method, colony_threshold, seconds, time).

The app is `index.html` plus `vendor/`, which holds Transformers.js 3.8.1 and its ONNX Runtime files
(copied unmodified from the npm package `@huggingface/transformers`), so the AI library loads from the
app's own site; the jsDelivr CDN is only a fallback. Publish the whole folder. It can be
served by any static host (Netlify, GitHub Pages).

An **About the app** page (link in the footer) states what the app uses, that it is an
experimental project of the lab, that it is free to use with no warranty because it has not
been validated yet, and gives the contact address.

Plant Disease Epidemiology Lab - Departamento de Fitopatologia - IDATA - UFV
