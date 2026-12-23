// Everything the player can choose. The game imports these lists too, so ids and colours have one home.
// Colours are sRGB hex. `flake` is the tint of the metallic flakes, `metal` how strong they show (0..1).

export const PAINTS = [
  { id: 'indigo', name: 'Indigo Blue', text: 'Deep dyed, like old workwear', srgb: '#1b2d4c', flake: '#5f82b8', metal: 0.5 },
  { id: 'tusche', name: 'Ink Black', text: 'Almost black, a cool grey in the light', srgb: '#101315', flake: '#4b5156', metal: 0.6 },
  { id: 'kiefer', name: 'Pine Green', text: 'Dark as the undergrowth after rain', srgb: '#1d3a2c', flake: '#6d9a72', metal: 0.5 },
  { id: 'torii', name: 'Torii Red', text: 'The red of the gates at the forest shrine', srgb: '#b32c17', flake: '#ff8a52', metal: 0.2 },
  { id: 'kastanie', name: 'Chestnut Brown', text: 'Warm and rich, made for autumn', srgb: '#472519', flake: '#b0714a', metal: 0.5 },
  { id: 'ginkgo', name: 'Ginkgo Yellow', text: 'Autumn leaves in their best week', srgb: '#c4942a', flake: '#ffd77a', metal: 0.3 },
  { id: 'nebel', name: 'Mist Silver', text: 'Cool silver that takes on any mood', srgb: '#8d9595', flake: '#e4ecec', metal: 0.8 },
  { id: 'schnee', name: 'Snow White', text: 'Clear, with a fine pearl', srgb: '#dcdcd6', flake: '#ffffff', metal: 0.15 },
];

export const RIMS = [
  { id: 'bronze', name: 'Bronze', srgb: '#7d5a35' },
  { id: 'graphit', name: 'Graphite', srgb: '#75797c' },
  { id: 'schwarz', name: 'Black', srgb: '#111314' },
  { id: 'silber', name: 'Silver', srgb: '#b4b9bb' },
  { id: 'gold', name: 'Matte Gold', srgb: '#a98a4c' },
];

export const CONDITIONS = [
  { id: 'moon', name: 'Moonlit Night', text: 'Only headlights, lanterns and the moon', clock: '23:30' },
  { id: 'sun', name: 'Komorebi', text: 'Sunlight falling through the leaves', clock: '15:20' },
  { id: 'overcast', name: 'Overcast', text: 'Soft light, dry ground', clock: '16:40' },
  { id: 'golden', name: 'Golden Hour', text: 'Low sun, long beams between the trunks', clock: '18:05' },
  { id: 'mist', name: 'Morning Mist', text: 'Short sight, damp ground', clock: '06:20' },
  { id: 'rain', name: 'Rain', text: 'Wet ground, little grip, brake early', clock: '14:15' },
];

export const MODES = {
  free: { name: 'Free Drive', text: 'Every lane open, arrows lead to the lanterns' },
  time: { name: 'Time Trial', text: 'Four sectors, one best time' },
  drift: { name: 'Drift', text: 'Sideways through every bend, points for angle and length' },
};

/**
 * The cars. `body` and `kit` say what is built (src/assets/car), `bars` is the card in the garage, 0..5.
 * `tune` holds factors on the numbers of src/game/vehicle/params.js, `tank` the seconds of nitro in a full tank.
 * The first one is what a new player gets.
 */
export const CARS = [
  { id: 'raijin', name: 'Raijin', full: 'Raijin GT', text: 'Big wing, more power. Loves the long straights', body: 'a', kit: 'wing', stripe: 1, paint: 'torii', rim: 'schwarz',
    bars: { Speed: 5, Grip: 4, Drift: 1, Nitro: 4 }, tank: 3.8, tune: { power: 1.12, drag: 0.9, downforce: 1.5, gripFront: 1, gripRear: 1.05, boost: 1.1 } },
  { id: 'hayate', name: 'Hayate', full: 'Hayate V12', text: 'The all-rounder. Calm, quick, forgives a lot', body: 'b', kit: null, stripe: 0, paint: 'indigo', rim: 'bronze',
    bars: { Speed: 3, Grip: 4, Drift: 3, Nitro: 3 }, tank: 3.4, tune: {} },
  { id: 'tanuki', name: 'Tanuki', full: 'Tanuki RS', text: 'Rally lamps and a loose tail. Goes sideways on its own', body: 'c', kit: 'rally', stripe: 2, paint: 'ginkgo', rim: 'silber',
    bars: { Speed: 2, Grip: 3, Drift: 5, Nitro: 4 }, tank: 4.2, tune: { power: 1, drag: 1.05, downforce: 0.8, gripFront: 1.04, gripRear: 0.93, boost: 1 } },
];
export const carOf = id => CARS.find(c => c.id === id) || CARS[0];

/** Where the game can be played, the link under every shared result. */
export const PLAY = 'https://claude.ai/artifact/QkHknuBhEr6DG6GBiKhBsK';
/** Words of a shared result. {value}: the time or the points */
export const SHARE = { time: '{value} on {route} in RAIJIN RUN. beat that.', drift: '{value} drift points on {route} in RAIJIN RUN. your turn.' };

export const MEDALS = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' };

/** Defaults for the settings object. Percent values are 0..100, renderScale 50..100. */
export const SETTINGS = {
  quality: 'auto', renderScale: 100, motionBlur: 70,
  cameraDistance: 'mid', cameraShake: 50,
  volumeEngine: 80, volumeForest: 70, volumeMusic: 40,
  arrows: 'on', damage: 'full', steerHelp: 'light', gears: 'auto', units: 'kmh', language: 'en',
};

export const QUALITY = [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']];

// `keys` marks tips about keys, they are not shown on touch devices.
export const TIPS = [
  'Slides, jumps and gates fill the nitro tank. Slides fill it fastest.',
  'Blue arrows mean open road: burn nitro. Red arrows mean brake.',
  'Hits dent the car and cost power. Gates mend a little, a lantern mends everything.',
  'The handbrake frees the tail. Then get on the throttle and countersteer.',
  'Leaves are more slippery than dirt. Look for the bright track in the middle.',
  'Sixteen stone lanterns stand in the town and the forest. Some are easiest to spot on a moonlit night.',
  'Lift just before the apex and the car turns in by itself.',
  { keys: true, text: 'Press F to stop time and take a photo.' },
  { keys: true, text: 'Press H to hide the display and see nothing but the road.' },
  'A drift chain continues if you are sideways again within three seconds.',
];

export const PHOTO = { fov: 45, focus: 5, aperture: 2.8, exposure: 0, tilt: 0 };
