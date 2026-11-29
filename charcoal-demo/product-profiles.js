const sharedAssets = '../burger-builder-demo/assets/';
const menuAssets = './assets/menu/';
const photo = (key, width, step = 0, motion = 'slice') => ({
  asset: menuAssets + key + '.webp', width, step, motion, offset: 0,
});
const componentPhotos = {
  beef: { asset: sharedAssets + 'beef.webp', width: .98, step: .125, offset: 0, motion: 'patty' },
  // Chicken and veggie patties stand a little proud of the bun so they read at a glance.
  // A crispy fillet, wider than the bun and uneven (scripts/build-chicken-fillet.py).
  chicken: { asset: './assets/chicken/fillet.webp', width: 1.12, step: .24, offset: .01, motion: 'patty' },
  veggie: photo('veggie', 1.0, .147, 'patty'),
  'dog-bottom': photo('roll-bottom', 1.08, .096, 'bread'),
  sausage: photo('sausage', .99, .058, 'patty'),
  'dog-top': photo('roll-top', 1.08, 0, 'crown'),
  chips: photo('chips', .97),
  nugget: photo('nugget', .31, 0, 'patty'),
};

const props = './assets/props/';
const roundClosers = new Set(['top', 'dog-top']);

// Serving layouts for products that are not stacked like a burger. Positions are
// fractions of the rig width: offset is horizontal, positionY is height above the
// surface. Earlier entries sit further back.
const tray = { key: 'tray', asset: props + 'tray.webp', width: 1.22, offset: 0, positionY: -.03, step: 0, motion: 'tray' };
// Fillings on an open hot dog lie along the sausage instead of covering it.
const openRoll = {
  cheese: { width: .50, offset: -.14, positionY: .075, motion: 'drape' },
  'extra-cheese': { width: .44, offset: -.10, positionY: .08, motion: 'drape' },
  egg: { width: .36, offset: .19, positionY: .085, motion: 'yolk' },
  halloumi: { width: .40, offset: -.02, positionY: .09 },
};
const nuggetSpots = [
  [-.26, .19, -12], [.0, .205, 9], [.26, .19, -5],
  [-.33, .045, 14], [-.07, .03, -8], [.20, .04, 11],
  [-.13, .27, 4], [.14, .285, -13], [.40, .11, 7],
];
const foodTypes = new Set(['burger', 'hot-dog', 'meal', 'plate']);

export function productProfile(product, burgerProfile) {
  // Products shown in an approved photograph (photo-scene.js).
  if (product.photo) return { name: product.name, visual: 'shish-photo', layout: 'photo', photo: product.photo };
  // Hot dogs have their own scene (hotdog-scene.js); meal deals keep the shared one.
  if (product.nuggets) return { name: product.name, visual: 'nuggets', layout: 'nuggets', product };
  if (product.hotdog) return { name: product.name, visual: 'hotdog', layout: 'hotdog', product };
  if (!product.visual) return { image: product.image, name: product.name, ...product.preview };

  const reference = new Map(burgerProfile.layers.map(layer => [layer.key, layer]));
  const optionKeys = new Set(product.optionGroups.flatMap(group =>
    group.options.flatMap(option => option.layerKeys ?? [])));
  const meal = product.visual === 'meal';
  const hotDog = product.components.includes('dog-bottom');
  const mainOffset = meal ? -.20 : 0;
  const mainScale = meal ? .71 : 1;
  const fixedLayerKeys = [];
  const main = [];
  const accessories = [];
  let cover;
  let nuggets = 0;

  function add(target, layer, fixed = true) {
    if (!layer) return;
    target.push(layer);
    if (fixed) fixedLayerKeys.push(layer.key);
  }

  for (const [index, key] of product.components.entries()) {
    if (key === 'drink') continue;
    const component = componentPhotos[key] ?? reference.get(key);
    if (!component) continue;
    const layerKey = reference.has(key) ? key : key + '-' + index;
    const configured = {
      ...component, key: layerKey, required: false,
      offset: (component.offset ?? 0) * mainScale + mainOffset,
      width: component.width * mainScale, step: component.step * mainScale,
    };
    if (roundClosers.has(key) && hotDog && !meal) {
      // An open roll seen from slightly above: the far half stands behind the sausage.
      add(accessories, { ...configured, motion: 'roll', offset: .015, positionY: .14, width: configured.width * .97, step: 0 });
    } else if (roundClosers.has(key)) {
      cover = configured;
    } else if (key === 'chips' && optionKeys.has('chips-bed')) {
      // Chips sold on their own: the portion choice swaps the regular and large serving.
      add(accessories, tray);
      // One chips bed for both portions, chips at the same size; the large
      // portion adds a second heap on top that drops in.
      add(accessories, { ...configured, key: 'chips-bed', motion: 'chips', width: 1.0, positionY: .04, offset: -.02 }, false);
      // Large: more chips, not bigger ones. Heaps fill the tray's corners and
      // raise the pile; each is the same photo at the bed's chip size.
      add(accessories, { ...configured, key: 'chips-large-left', motion: 'chips', width: .62, positionY: .03, offset: -.27, restingAngle: -9 }, false);
      add(accessories, { ...configured, key: 'chips-large-right', motion: 'chips', width: .62, positionY: .05, offset: .25, restingAngle: 8 }, false);
      add(accessories, { ...configured, key: 'chips-large-heap', motion: 'chips', width: .86, positionY: .17, offset: .04, restingAngle: 6 }, false);
    } else if (key === 'chips') {
      const width = meal ? .56 : 1.03;
      add(accessories, { ...configured, motion: meal ? configured.motion : 'chips', width, positionY: 0, offset: meal ? .36 : 0 });
    } else if (key === 'nugget' && !meal) {
      if (!nuggets) add(accessories, tray);
      const [x, y, turn] = nuggetSpots[nuggets++];
      add(accessories, { ...configured, motion: 'nugget', width: .27, offset: x, positionY: y, restingAngle: turn });
    } else if (key === 'nugget') {
      const row = Math.floor(nuggets / 3);
      const col = nuggets % 3;
      const width = meal ? .54 : .285;
      add(accessories, {
        ...configured, width, offset: meal ? -.27 : (col - 1) * .30 + (row % 2) * .035,
        positionY: row * .188, restingAngle: ((nuggets++ * 17) % 29) - 14,
      });
    } else {
      const hotDogMotion = hotDog && !meal ? { dog: { 'dog-bottom': 'roll', sausage: 'sausage' }[key] } : {};
      add(main, hotDog && !meal && openRoll[key] ? { ...configured, ...openRoll[key], step: 0 } :
        hotDogMotion.dog ? { ...configured, motion: hotDogMotion.dog } : configured);
    }
  }

  // A larger nugget portion adds pieces to the same serving.
  if (optionKeys.has('nuggets-extra-0')) {
    for (let extra = 0; extra < 3; extra++) {
      const [x, y, turn] = nuggetSpots[6 + extra]
      add(accessories, {
        ...componentPhotos.nugget, motion: 'nugget', key: 'nuggets-extra-' + extra, width: .27,
        offset: x, positionY: y, restingAngle: turn,
      }, false)
    }
  }

  // Standalone products and the sandwich use their menu photograph or cut-out.
  if (!foodTypes.has(product.visual)) {
    add(main, {
      key: 'menu-photo', asset: product.cutout ?? product.image, motion: 'slice',
      width: product.sceneWidth ?? (product.categoryId === 'drinks' ? .56 : .79),
      offset: 0, step: 0, positionY: 0, menuPhoto: !product.cutout && product.categoryId !== 'sides',
    });
  }

  const represented = new Set(main.map(layer => layer.key));
  let sauceLane = 0;
  for (const layer of reference.values()) {
    if (!optionKeys.has(layer.key) || represented.has(layer.key)) continue;
    const scale = mainScale * (hotDog && !layer.sauce ? .74 : 1);
    // Chips: sauce squeezed in a zigzag along the heap, not the burger spiral.
    const chipsSauce = layer.sauce && optionKeys.has('chips-bed')
    const placed = chipsSauce ? { offset: -.02, positionY: .17 + (sauceLane++ % 3) * .035, width: .78, path: 'zigzag' } :
      hotDog && !meal && layer.sauce ? { offset: 0, positionY: .105, width: .80, path: 'zigzag' } :
      hotDog && !meal && openRoll[layer.key] ? { ...openRoll[layer.key], step: 0 } :
      {};
    add(main, {
      ...layer, required: false, width: layer.width * scale,
      step: layer.step * scale, offset: layer.offset * scale + mainOffset, ...placed,
    }, false);
  }
  // Side dishes and a chosen drink stay beside the main during assembly.
  for (const choice of product.optionGroups.flatMap(group => group.options)) {
    const key = choice.layerKeys?.find(id => id.startsWith('drink-'));
    if (!key) continue;
    add(accessories, {
      key, asset: choice.cutout ?? choice.image, width: choice.sceneWidth ? choice.sceneWidth * .7 : .255,
      offset: .57, positionY: .05, motion: 'slice', menuPhoto: !choice.cutout, step: 0,
    }, false);
  }
  add(main, cover);
  return {
    name: product.name, visual: product.visual, fixedLayerKeys,
    layers: [...accessories, ...main], closingLayerKey: cover?.key,
    timings: product.visual === 'photo' ? { drop: 360 } :
      product.visual === 'plate' ? { drop: 242, settle: 80 } : undefined,
  };
}
