# Teevko One — research notes (2026-11-16)

Sources (fetched 2026-11-16):
- Home: https://www.teevko.com/en
- Product + specifications: https://www.teevko.com/en/product (#specifications, #configure)
- Architects page (drawings/3D on request): https://www.teevko.com/en/architects
- Product images (Next.js static media on teevko.com):
  - https://www.teevko.com/_next/static/media/teevko-one-three-quarter.0daj10hfu9cv4.jpg
  - https://www.teevko.com/_next/static/media/teevko-one-front-open.0x85yqrxe-wtg.jpg
  - https://www.teevko.com/_next/static/media/teevko-one-interior.0p.a.edy0f9au.jpg
  - https://www.teevko.com/_next/static/media/teevko-one-overhead.1683y0xta8mnq.jpg
  - OG image: https://teevko.com/images/teevko-one-three-quarter.jpg
  Local copies: ./assets/*.jpg (1450x1800 each)

## Official specs (teevko.com/en/product, "Every number, in one place")
| Item | Value |
|---|---|
| Exterior dimensions | **120 × 120 × 225 cm** (W × D × H; the site listed 245 cm, Teevko confirmed 225 cm on 22 Dec 2026) |
| Interior height | 204 cm |
| Footprint | ~1.4 m² |
| Sound reduction | 30 dB (ISO 23351-1, Class A level) |
| Wall construction | 40 mm acoustic sandwich panel |
| Acoustic core | 50–70 mm mineral wool, 80–100 kg/m³ |
| Door | Acoustic laminated tempered glass, compression seal |
| Ventilation | Silent DC fans, full air change ~60 s |
| Lighting | LED, 4000K, video-optimised |
| Power | 2× 230V outlets, USB-A, USB-C |
| Mobility | Hidden lockable castors + levelling feet |
| Assembly | 2 people, < 2 hours |
| Warranty | 3 years; all parts individually replaceable |
| Lead time | Next delivery batch February 2027 (teevko.com, Dec 2026; previously listed as 2 weeks); made in Skopje |
| Price | from €4,900 delivered |

Wall layers (outside → inside): exterior finish (powder-coated steel or fabric wrap) → rigid high-density board → 50–70 mm mineral wool → inner panel → acoustic foam → felt finish.

Configure options (product#configure): custom exterior RAL colour +€180; face-illuminating video LED strips +€120; occupancy indicator light (exterior) +€150; LAN port +€80; custom laser-cut logo panel +€200; professional installation from €150. Teevko One+ = custom.
"Range of exterior finishes and interior felt colours" — no named colour list / codes published.

Features: height-adjustable desk, 4000K LED, silent ventilation, power, recycled-fibre acoustic felt interior, coat hook & shelf, comfortable seating.

## Visual observations from official renders (used for the procedural model)
- Exterior: silver/grey brushed-aluminium-look shell; rounded aluminium corner extrusions with polished end caps on top corners; flat silver roof; small levelling feet visible at corners.
- Front: dark-grey inner frame with large rounded-corner glazed opening; full-height clear glass door, hinges on the LEFT (3 hinges), vertical stainless bar handle (two standoffs). Renders are inconsistent on handle side; model uses hinges left, handle near the free (right) edge.
- "Teevko." logo printed (white/frosted) on the upper part of the glass door; small corner crop-mark graphics on glass.
- Interior: side walls dark charcoal felt; back wall has a light/off-white central panel flanked by dark felt; ceiling dark felt with square 4000K LED panel; small fan/vent grille top corner.
- Wall-mounted folding desk with oak/light-wood top and silver bracket on the right side wall (~105–110 cm height → standing/stool height).
- Black upholstered bar stool on chrome pedestal with footring.
- Grey felt floor.
- Note: the renders visually suggest the booth is deeper than it is wide (proportions look ~1.0 W : 1.2 D), while the spec table states 120 × 120 cm. The app uses the official 120 × 120 × 225 cm, but dimensions are configurable in src/config.js if Teevko confirms different W/D.

## Brand palette (teevko.com CSS variables)
--paper #f4efe6, --paper-2 #fbf9f4, --beige #e6decc, --beige-2 #ded4be, --ink #0e0e0e, --body #2a2926, --muted #7a7368, --hairline #dbd3c2. Font: system UI sans. No logo file found (wordmark is text "Teevko." in the renders).

## 3D / CAD
No downloadable GLB/CAD found publicly. The Architects page says 2D drawings (DWG/DXF), "3D models for your visualisations" and spec sheets are available **on request** ("Request the specification pack"); BIM "coming soon". So an official 3D model likely exists — ask Teevko (hello@teevko.com) for it.

## User-supplied reference renders (2026-11-16)
The four uploaded JPGs (front door-open, three-quarter, interior, overhead) are byte-identical to the teevko.com images above (copied to assets/reference/). The two uploaded PNGs (front render, wide office scene) and the two MP4s were **not present on the box** at build time (attachments folder empty), so they were used only via the parent's written description: tall ~1:1 footprint, brushed silver shell, rounded corner profiles with chrome caps, dark bezel, large-radius frameless glass door hinged left (3 hinges), long bar handle, "Teevko." on the glass near the top, crop marks, 4000K square ceiling LED, perforated dark felt ceiling, charcoal or light-grey felt walls, cream back strip, oak desk on a curved bracket (right wall), black tulip stool, grey felt floor, adjustable feet.
