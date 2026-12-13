const seedFor = async (s, tag) => {
  globalThis.location = { search: '?seed=' + s };
  return import('./port/seed.js?' + tag);
};
const channels = [0, 1, 2, 3, 4, 5, 6, 7];
const table = (m) => channels.map((c) => m.pick(c, 6)).join(',');
const a = await seedFor('1', 'a');
const b = await seedFor('2', 'b');
const again = await seedFor('1', 'c');
const same = table(a) === table(again);
const differ = table(a) !== table(b);
console.log(JSON.stringify({ seed1: table(a), seed2: table(b), repeatable: same, seedsDiffer: differ }));
if (!same || !differ) process.exit(1);
