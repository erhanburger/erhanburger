const cards = './assets/hotdog/card-';

// Hot dogs are shown in their own scene (hotdog-scene.js): an open roll with
// the sausage inside it. `base` lists the toppings the product comes with.
const hotDog = (id, name, basePricePence, base, policy, components) => ({
  id,
  name,
  basePricePence,
  image: cards + id + '.webp',
  categoryId: 'hot-dogs',
  policy,
  visual: 'hot-dog',
  hotdog: { base, card: cards + id + '.webp' },
  components,
});

export default [
  hotDog('hot-dog', 'Hot Dog', 470, [], 'hotdog', ['dog-bottom', 'sausage', 'dog-top']),
  hotDog('hot-dog-with-cheese', 'Hot Dog with Cheese', 490, ['cheese'], 'hotdog-cheese', ['dog-bottom', 'sausage', 'cheese', 'dog-top']),
  hotDog('hot-dog-with-cheese-and-egg', 'Hot Dog with Cheese and Egg', 580, ['cheese', 'egg'], 'hotdog-cheese',
    ['dog-bottom', 'sausage', 'cheese', 'egg', 'dog-top']),
];
