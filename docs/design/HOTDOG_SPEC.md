# Hot dog: visual, interaction and option specification

Client brief, 29 November 2026. Applies to Hot Dog, Hot Dog with Cheese, Hot Dog with Cheese and Egg, and Meal Deal 5 (Hot Dog, Chips & Drink: the same scene with its chips and the chosen drink beside the roll; toppings are the hot dog's plus the meal deals' free Cheese from the live menu). Deal 5 was missed at first and added after the client spotted it. The Special Requests feature from the same brief applies to every product and is described at the end.

## Problems found in the old scene (root causes)

| Symptom | Cause in the code |
|---|---|
| Sausage in front of the roll | `product-profiles.js` stacked roll-bottom, sausage, then the roll-top *behind* as an accessory. Nothing was ever drawn in front of the sausage, so it could not sit inside the roll. |
| Cheese a small square stuck on the front | The burger cheese slice, scaled to 50% and offset, drawn after the sausage. |
| Toppings piled like a burger | The burger layer list (lettuce, tomato, onion rings…) reused with a 0.74 scale on top of the roll. |
| Sauces cover each other | Every sauce used one zigzag at the same height and offset (`positionY .105`, `path: 'zigzag'`). |
| Too much space above the food | Rig width capped at 440 px and 60% of the stage. |

Coordinates were never the problem; the hot dog needed its own scene.

## Method chosen

Photographic layers that share one camera (front, a little above), built by `scripts/build-hotdog-assets.py` from the photographs already approved for the site (roll, sausage, cheese, egg, halloumi). Pillow and NumPy only; £0.

- **Far half of the roll**: the crust photo with the toasted cut face laid over its lower part, shaded darker towards the hinge.
- **Sausage** with a baked contact shadow and occlusion on the crumb.
- **Near half of the roll**: the crust photo turned over, shaded from a lit lip to a dark underside, with a sliver of toasted crumb along the cut edge. It is drawn over the sausage, so the sausage is inside the roll.
- Each layer is exported cropped, with its box in plate units, to `charcoal-demo/hotdog-plate.js` (generated). Menu cards are stills of the same layers (`assets/hotdog/card-*.webp`), so cards always match the builder.

Rejected: reusing burger layers with new coordinates (wrong geometry); 3D (CG look at £0, heavy); one photo per combination (too many combinations); procedural drawing of fried onions (see below).

## Placement rules (hotdog-scene.js, `layoutToppings`)

- **Cheese**: melted over the sausage's crown, uneven edge, drips down its front; the near half of the roll hides the lower drips. Extra cheese adds a second, shorter layer offset along the sausage.
- **Halloumi × 2**: two grilled slices tucked along the far side of the sausage, between it and the roll, so they stay visible whatever else is chosen.
- **Egg**: one fried egg over the sausage, its lower edge inside the roll. Two eggs (Hot Dog with Cheese and Egg plus Egg) overlap; side by side they read as eyes.
- **Order, back to front**: far roll · halloumi · sausage · cheese · extra cheese · egg(s) · fried onions · near roll · sauces.
- Nothing floats: each topping is placed from the sausage's measured crown line.

## Sauces

One lane per sauce on the top of the sausage, each with its own depth, pattern, thickness and colour (`sauceLanes`): ketchup zigzag, mustard gentle wave, mayonnaise fine zigzag at the front, garlic mayonnaise wide zigzag, burger sauce a straight bead, BBQ small loops, chilli a fine wave. Each sauce's own bottle squeezes it, the line forms under the nozzle, the bottle leaves and the line stays. Removing a sauce fades only that sauce. The engine (`sauce-engine.js`) is shared with the chicken shish; a scene supplies the lanes.

Salt and vinegar stay in the Sauces group (the live menu offers them on every item); not changed without the client.

## Options

- Toppings: Extra cheese (+£0.30), Egg (+£0.60), Halloumi × 2 (+£2.00). Prices unchanged from the live menu.
- Removed for hot dogs only: Lettuce, Pickle (gherkin), Tomato, Cucumber, Onion (raw), All salad; and Plain, No Veggie, No onion, No pepper, which only applied to salad and vegetables. "No cheese" stays for the two cheese variants.
- **Fried onions**: free (client decision, 29 November 2026). The client wants to see our image first; if they do not like it, a ChatGPT image replaces it (request below).

## Fried onions: method, failed attempts and the ChatGPT fallback

Used: four cooked white onion strips that lie alone on the client's griddle photo, cut out (glare holes filled from neighbouring colour), taken to fried golden-amber and heaped along the sausage (`assets/source/hotdog/onion-piece-*.png`). The texture is real onion, so it reads as food.

Failed attempts, not to be repeated:

1. Procedural strands drawn with Pillow, three variants (outlined arcs, long thin strands, curled wide strands): they read as noodles, worms, hay or wood shavings, never cooked onion.
2. Keying every onion in the griddle photo: most touch chicken and peppers and come out broken. Only isolated strips work.

Request for ChatGPT (one image):

> Photorealistic food photograph: a small loose heap of soft fried white onion strips, lightly caramelised golden-amber with a few darker edges, glossy, translucent where thin. Shot from the front and about 30° above, soft warm light from the upper left, no plate, isolated on a plain pure black background, 3000 × 1200 px, PNG. The heap is long and low (about 4:1), as if laid along a hot dog sausage.

The scene takes it as `assets/hotdog/fried-onions.webp` once cut out and added to the build script.

## Known limits

- The roll and sausage photos are about 480 px wide; on a large desktop the layers are upscaled about 1.6× and look slightly soft. Sharper source photos would fix this without code changes.
- The egg's preparation in the shop (whole fried egg, folded or cut) is not verified; the scene shows a whole fried egg.
- Cheese is a processed slice melted from the existing photo; it is plausible, but a real photo of the shop's hot dog with cheese would be better.

## Special Requests (all products)

- One free-text note per basket line: "Special requests (optional)", placeholder "Any special requests? e.g. no onions, sauce on the side, extra napkins…", help text "Special requests are subject to availability and may incur an additional charge."
- On products with choices it is the last tab; on items without choices (drinks, chocolate) it sits under the item. A new field on every product page, so a note never moves to another product.
- Cleaned to one line of at most 140 characters (line breaks become " / ", control characters removed, emoji kept whole). Set only as text, never as HTML.
- Lines with different requests stay separate; the same product, choices and request merge. Requests can be added, changed or removed in the basket ("Edit request"); a change that matches another line merges the two. Quantity changes and page reloads keep the request. Baskets saved before this feature load with no request.
- WhatsApp: printed under its item as "📝 Request: …"; empty requests print nothing. The request never changes choices or price; the kitchen decides. The order-wide note is now labelled "Note for the whole order". Allergy advice is unchanged ("please call us before ordering").
