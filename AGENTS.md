# Roller ve çalışma kuralları

- Proje sorumlusu `burger-builder` dalındaki kararları ve görevleri günceller, entegrasyonu inceler ve teslimatı doğrular.
- Gerektiğinde 3D görsel uzmanı malzeme geometrisi, yüzey dokuları, ışık ve mobil GPU bütçesinden sorumludur. Önceki oturumda bu rol için bir ajan kullanıldı.
- Gerektiğinde web entegrasyon uzmanı özelleştirme penceresi, dokunmatik ve klavye etkileşimi, 2D yedek görünüm ve sepet uyumluluğundan sorumludur. Önceki oturumda bu rol için bir ajan kullanıldı.
- QA sorumlusu masaüstü ve mobilde görseli, malzeme değişimini, etkileşimleri, yedek görünümü ve sepete eklemeyi doğrular.
- Yalnızca somut ihtiyaç olduğunda uzman ajan oluştur. Görev, dosya kapsamı ve kabul ölçütlerini belirt.
- Çalışmayı `burger-builder` dalında tut. `main` değişiklikleri, üretim dağıtımı ve ücretli hizmetler için açık onay al.
- Önemli kararları ve test sonuçlarını `PROJECT_STATE.md` ve `TASKS.md` dosyalarına yaz. Kimlik bilgilerini depoya ekleme.

## Permanent customer-facing language and currency rules

- Use British English across the entire Er-Han Burger website. This includes every page, menu, product description, ingredient name, button, animation caption or status, notification, error message, basket and checkout screen, including accessible names and fallback states.
- Customer-facing interfaces must contain no Turkish text. Display all prices in pounds sterling (GBP) with the £ symbol. Use British English terms such as “Customise” and “Add to basket”.
- Apply these rules to all future design and development tasks. Include them explicitly in every subagent brief and verify them during review.
- Obtain the user's approval before implementing a proposed new interface, integrating it into the existing website or modifying the live website.

## Permanent Product Builder architecture

- Build a shared, data-driven Product Builder for the full Er-Han Burger menu. Support beef, chicken and veggie burgers, hot dogs, chicken shish, chicken nuggets, chips, onion rings, mozzarella sticks, meal deals and other existing products and sauces.
- Product data defines portions, prices in integer pence, choice groups and rules, images, and optional animation profiles. Reuse approved ingredient assets, sauce animations and interface components across products. A new menu product should require catalogue data and its approved assets, with no changes to the shared builder for supported layouts and animation types.
- Use the existing menu as the source for products, portions, ingredients and prices. Wait for user approval before generating other product imagery. Half Pounder with Cheese is the initial implementation and QA product.

## Permanent independent review workflow

- The Master Agent coordinates eight specialist roles: UI/UX Designer, Frontend Developer, Animation Specialist, Food Visualisation Expert, Customer Experience Agent 1, Customer Experience Agent 2, Independent UX Critic, and QA & Testing Agent. When concurrency is limited, sequence the roles or pair related delivery roles. Keep the two customer agents independent of design and implementation.
- Begin with independent browser journeys. Customer agents select products, customise and add to the preview basket on desktop and mobile. The critic and QA review discoverability, commercial and menu logic, accessibility, realism, motion and edge cases.
- Share evidence across roles, agree the smallest verified improvements, implement on `burger-builder`, and ask independent agents to retest. Limit each development task to three improvement rounds. Verify facts against the approved menu or user instructions. Record unresolved prices, ingredients and commercial rules.
- Match the preparation and animation to the actual product. Preserve the approved Charcoal Studio language, British English and GBP. Commit and push reviewed work as it is completed. Release or changes to the live site require separate user approval.

## Permanent product-scene principles (client brief, 29 November 2026)

- Each product category has its own placement rules (geometry, layer order, where toppings and sauces go). Hamburger layers and stacking are never applied to another product without thought. A shared engine handles timing, adding and removing, loading, selection state, interruption, replay and performance; product scenes own geometry, camera, scale, depth order, sauce paths and preparation order (`hotdog-scene.js`, `photo-scene.js`, `sauce-engine.js`).
- The selection is the single source of truth. Animations only show the way to it: they can be interrupted, never decide the result, and the final scene always matches the current choices and price.
- Visual realism matters as much as working code. Judge it from real browser screenshots and animation frames, never from code or passing tests. A reviewer who cannot see the images does not approve them.
- Menu cards and the interactive scene must match (cards are stills of the same layers).
- Several sauces must stay distinguishable: each sauce has its own lane and pattern; one sauce never hides another.
- Every orderable product supports a per-line special request (`special-requests.js`). Requests never change choices, prices or allergy advice.
- Independent critics' reasoned vetoes are acted on. Failed methods are recorded (e.g. `docs/design/HOTDOG_SPEC.md`, `docs/design/SHISH_IMAGING_PLAN.md`) and not repeated. Work not actually done is never reported as done.

## Permanent rule: a product change covers every place the product appears (client correction, 29 November 2026)

- The hot dog scene and toppings were changed for the three hot dog products but not for Meal Deal 5 (Hot Dog, Chips & Drink), which still showed the old burger-style hot dog and salad options on the home page and in its builder. The client found it; the developer and every review agent missed it because their briefs listed only the three hot dog products.
- Before changing a product, list every product and page that contains it: meal deals and combos (`products/deals.js` components), home page popular deals and category covers, menu cards, pairings, basket and WhatsApp lines. Search the catalogue for its components and ids (e.g. `grep -n "dog-\|hot-dog" charcoal-demo/products/*.js`). Either apply the change to all of them or record why one is excluded and tell the client in the same report.
- Every critic, QA and customer brief names those related products and pages explicitly and asks the agent to check the home page and the meal deals for consistency. Customer agents also browse from the home page, not only from direct product links.
- "Kept for a separate review" is never a silent exclusion: it goes in the client report as an open item.
- Motion is checked frame by frame on every layout variant of a scene (standalone product and meal deal, phone and desktop): the bottle's nozzle must sit on the end of the sauce line as it forms. A still of the finished picture does not prove the motion is right (client correction, 29 November 2026: on Deal 5 the bottle ran ahead of the sauce).

## Permanent meal architecture (client brief, 29 November 2026)

- A meal deal is the main product's own scene and options plus the shared meal sides (`meal-sides.js`: chips and the chosen drink). It never uses the generic burger `meal` policy or a single stand-in component for its main item. Deal 4 (nuggets) and Deal 5 (hot dog) follow this; Deals 1, 2, 3 and 6 still use the older shared meal scene and should move when their products are reworked.
- Before a drink is chosen, a neutral bottle stands in; a brand is never shown as the customer's choice.
- Portion choices change the real number of pieces on screen; size is never faked by scaling one image.
- Unverified meal prices (e.g. 9 nuggets in a meal) are not guessed: the option stays hidden behind a named constant and the client is asked.

## Permanent home, navigation and portion rules (client brief, 29 November 2026)

- The site is an ordering experience first. The home page opens on food imagery with one order button (to the full menu) and the menu categories right after it; brand story, how ordering works, opening hours and location come below. No product-specific shortcuts (e.g. "Build a Half Pounder") and no decorations over the food.
- Navigation is Home, Menu and Basket on every page. A product page always leads back to the menu.
- Portions are shown by the amount of food, never by scaling one picture: chips share one bed with chips at the same size and Large adds a heap; nuggets add pieces. Choice tiles show the portion difference.
- Each product keeps its own identity in the picture: the chicken burger shows a wide, uneven crispy fillet (`assets/chicken/fillet.webp`), the veggie burger a round patty. Watermarked references are used only as guides, never as assets.

## Permanent brand colour system (client brief, 29 November 2026)

- The site uses the kiosk's red, black and white: red brand header (ER-HAN white, BURGER heritage yellow #F5C629, yellow nowhere else), matte black grounds, white cards, sheet and ticket with a thin red edge, red actions, black bottom bar with the red basket. Tokens in `tokens.css`; `.surface-dark` flips text and fills for black grounds, cards restore light tokens. Never hard-code colours in components.
- Red text on black uses #EF4A45 (large) or #FF6B66 (small); the signage red #B50920 is for fills and red on white. Every new component is checked for contrast on both grounds (text 4.5:1, edges and focus rings 3:1).
- Food photographs, scenes and animations are never recoloured or filtered.
