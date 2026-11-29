# Chicken Nuggets and Deal 4: product architecture and visuals

Client brief, 29 November 2026.

## Root causes found

- Deal 4 was defined with one `'nugget'` component and the shared `meal` policy, so it showed one oversized nugget, every burger topping and the burger preferences.
- Sauces fell back to the burger "spiral" path.
- The meal scene stacked the main item like a burger, and a branded drink was shown before the customer chose one.

## Architecture

- **One nuggets component** (`nugget-layout.js` + `nugget-scene.js`) used by Chicken Nuggets, Deal 4 and both menu cards.
  - The layout (positions, shape, turn, tone of each nugget), the tray, the sauce lines and the animations are shared.
  - Customer choices and basket lines stay separate per product.
- **Meal sides** (`meal-sides.js`): chips and the chosen drink beside the main item.
  - Used by Deal 4 and Deal 5 (hot dog). A future meal is "the main item's scene + meal sides".
  - Before a drink is chosen, a plain neutral bottle stands in, so no brand is shown as if chosen.
- **Sauce engine** (`sauce-engine.js`):
  - Shared timing, queue, bottle and piped-bead painter.
  - Each scene supplies its own sauce paths: hot dog lanes along the sausage; nugget lines that ride over the nuggets and break off at the gaps.

## Options

- **Chicken Nuggets:** Pieces (6 pieces £3.90, 9 pieces +£1.00, from the live menu), Sauces, Special requests.
- **Deal 4:**
  - Groups: Pieces, Choose your drink (required), Sauces, Chips (Salt on chips, Vinegar on chips, offered on meals by the live menu), Special requests.
  - No burger toppings or preferences.
  - Sauces are for the nuggets; nothing is put on the chips unless chosen there.
- **Client decision (29 November 2026):** Deal 4 has 6 nuggets; 3 more cost +£1.50 (`mealNineUpgradePence = 150`). Meal cards show a plain bottle, which changes when the customer chooses a drink.

## Visuals

- **Nugget shapes:** five, made from the approved nugget photo by gentle mesh warps and re-lighting (`scripts/build-nugget-assets.py`).
  - Each piece in a portion has its own shape, turn, size (±7%) and tone, plus a tight and a soft contact shadow.
  - Strong warps made flat discs, notches and cut edges; they were rejected.
- **Changing portion:**
  - 6 → 9: the six stay in place and three more drop into the gaps.
  - 9 → 6: three lift out.
  - Sauces are lifted during the change and laid again on the new arrangement.
- **Option tiles:** small trays of 6 and of 9.
- **Deal 4 composition:** the same tray of nuggets, the chips on the same tray as the Chips product, and the chosen drink.

## Independent review (visual critic)

| Round | Score | Verdict | Main remaining points |
|---|---|---|---|
| 1 | 4.9 | Reject | Cloned nuggets, no contact shadows, sauce bridging gaps, chips loose, small drink, ghost nugget |
| 2 | 5.2 | Reject | Some warped shapes bad, back-row sauce still continuous, cards, shadows weak |

The critic's view: real sauce behaviour, shared lighting and a natural random pile need real photography; compositing keeps reading as layers.
