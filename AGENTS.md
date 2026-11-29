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
