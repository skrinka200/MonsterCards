'use strict';
const ELEMENTS = {
  fire:     {name:'Fire',     icon:'🔥', c1:'#ff7a45', c2:'#c9341d', bg:'#ffe1cf', strong:['nature','ice']},
  water:    {name:'Water',    icon:'💧', c1:'#4fb3ff', c2:'#1f6fc4', bg:'#d6eeff', strong:['fire','earth']},
  wind:     {name:'Wind',     icon:'🌪️', c1:'#9ee6da', c2:'#3f9f96', bg:'#e4fbf7', strong:['earth']},
  nature:   {name:'Nature',   icon:'🌿', c1:'#72cf5b', c2:'#2f8a35', bg:'#e2f7d8', strong:['water','earth']},
  electric: {name:'Electric', icon:'⚡', c1:'#ffd93d', c2:'#d99a00', bg:'#fff5c7', strong:['water','wind']},
  ice:      {name:'Ice',      icon:'❄️', c1:'#bfe9ff', c2:'#5aa9d6', bg:'#eef9ff', strong:['nature','wind']},
  earth:    {name:'Earth',    icon:'🪨', c1:'#c99a6b', c2:'#86603c', bg:'#f3e6d6', strong:['fire','electric']},
  shadow:   {name:'Shadow',   icon:'🌑', c1:'#8d6ccf', c2:'#4a2f86', bg:'#e6ddf7', strong:['light']},
  light:    {name:'Light',    icon:'✨', c1:'#fff0a6', c2:'#e0b84a', bg:'#fffbe6', strong:['shadow']}
};

const RARITIES = [
  {key:'common',    name:'Common',    color:'#8a958c', hp:50,  def:10, pow:18, sell:8},
  {key:'uncommon',  name:'Uncommon',  color:'#2faa4a', hp:65,  def:15, pow:24, sell:18},
  {key:'rare',      name:'Rare',      color:'#2f7de1', hp:85,  def:21, pow:31, sell:45},
  {key:'epic',      name:'Epic',      color:'#9b4fd6', hp:110, def:28, pow:40, sell:120},
  {key:'legendary', name:'Legendary', color:'#e8a317', hp:145, def:38, pow:52, sell:400}
];

const FINISHES = {
  normal:  {name:'Normal',  mult:1,    sell:1},
  matte:   {name:'Matte',   mult:1.05, sell:1.25},
  shiny:   {name:'Shiny',   mult:1.2,  sell:3},
  damaged: {name:'Damaged', mult:0.8,  sell:0.4}
};

// Twenty species per element, cycling through the five rarity tiers: [name, ability]
const NAMES = {
  fire:     [['Embit','Spark Nip'],['Cindrel','Coal Toss'],['Pyrook','Flame Wing'],['Magmaw','Lava Bite'],['Solgrim','Inferno Crown'],['Ashkit','Cinder Pounce'],['Torchimp','Blazing Jab'],['Scorchowl','Ember Dive'],['Volcarok','Magma Crash'],['Dawnflare','Solar Burst'],['Kindlet','Warm Glow'],['Flarefox','Foxfire Dash'],['Searfin','Heat Wave'],['Chargrip','Coal Crusher'],['Pyrelord','Crown of Cinders'],['Blazebug','Tiny Bonfire'],['Furnaceon','Molten Spin'],['Redwyrm','Dragon Breath'],['Calderox','Volcano Heart'],['Sunforge','Worldfire']],
  water:    [['Dribble','Bubble Pop'],['Finlet','Splash Tail'],['Coralisk','Tide Lash'],['Maelor','Whirlpool'],['Abyssar','Ocean Wrath'],['Puddlepup','Ripple Roll'],['Reefin','Coral Spike'],['Shellback','Tidal Guard'],['Deepmaw','Abyss Bite'],['Monsoonix','Tempest Wave'],['Dewdrop','Water Wiggle'],['Minnowisp','Fin Flick'],['Kelpup','Seaweed Snare'],['Turtide','Shell Surge'],['Leviara','Great Current'],['Brookit','Creek Skip'],['Jellygleam','Sting Spark'],['Riptalon','Riptide Slash'],['Trenchjaw','Pressure Crush'],['Tsunamire','Endless Wave']],
  wind:     [['Puffit','Gentle Gust'],['Zephlet','Air Slice'],['Galewisp','Cyclone'],['Stratowl','Sky Dive'],['Tempestra','Hurricane'],['Breezbit','Whirl Hop'],['Kitefin','Gust Glide'],['Cloudram','Storm Horn'],['Jetstream','Wind Rush'],['Skyrend','Cyclone Crown'],['Whiffle','Breeze Boop'],['Pinwheel','Spin Dash'],['Swiftail','Tailwind'],['Nimbuskit','Cloud Pounce'],['Aerosaur','Jetstream Roar'],['Driftling','Float Along'],['Swooplet','Wing Flick'],['Gusthorn','Airquake'],['Cyclonox','Eye of Storm'],['Highwing','Sky Dominion']],
  nature:   [['Sproutle','Leaf Flick'],['Mossun','Vine Whip'],['Thornix','Thorn Storm'],['Barkhorn','Root Slam'],['Verdantis','Forest Fury'],['Acornix','Nut Toss'],['Bloomoo','Petal Puff'],['Fernfang','Bramble Bite'],['Wildroot','Canopy Crush'],['Elderbloom','Worldtree Call'],['Seedlet','Seed Pop'],['Mushmew','Spore Puff'],['Vinekit','Tangle Tap'],['Petalhorn','Bloom Charge'],['Groveguard','Ancient Roots'],['Cloverbit','Lucky Leaf'],['Pollenox','Golden Dust'],['Brambleback','Thicket Slam'],['Mossmaw','Overgrowth'],['Evergrove','Forest Reborn']],
  electric: [['Zappip','Static Poke'],['Voltkit','Jolt Dash'],['Amperoo','Shock Kick'],['Stormane','Thunder Roar'],['Raijolt','Sky Breaker'],['Bitzap','Spark Skip'],['Coilisk','Arc Snap'],['Ampereon','Pulse Wave'],['Thundrake','Volt Claw'],['Overnova','Starstrike'],['Sparko','Static Hop'],['Zipster','Quick Zap'],['Capacub','Charge Up'],['Neonix','Neon Flash'],['Voltitan','Mega Discharge'],['Tinglet','Tiny Tingle'],['Wirewolf','Cable Bite'],['Arclight','Thunder Arc'],['Shockjaw','Voltage Crash'],['Stormcore','Infinite Current']],
  ice:      [['Frostik','Chill Breath'],['Snowble','Snow Roll'],['Glacub','Icicle Claw'],['Cryowyrm','Frozen Coil'],['Borealix','Absolute Zero'],['Flurrit','Snow Puff'],['Icetail','Frost Flick'],['Rimehorn','Glacier Guard'],['Wyrmice','Blizzard Coil'],['Everfrost','Polar Eclipse'],['Chillip','Cold Snap'],['Pompuff','Snowball Toss'],['Sleetle','Sleet Spin'],['Tuskicle','Ice Charge'],['Frostmaw','Whiteout'],['Mittensnow','Cozy Flurry'],['Shardfox','Crystal Pounce'],['Glacierox','Iceberg Slam'],['Hailstormer','Hail Barrage'],['Zerozen','Eternal Winter']],
  earth:    [['Pebblin','Rock Toss'],['Claydo','Mud Slap'],['Cragmite','Stone Charge'],['Terrok','Quake'],['Gaiathan','Mountain Fall'],['Dustbun','Pebble Kick'],['Mudpup','Bog Bounce'],['Ironhide','Boulder Bash'],['Quakodon','Fault Line'],['Worldbreaker','Continental Shift'],['Gravelit','Dust Puff'],['Duneling','Sand Skitter'],['Slateback','Plate Guard'],['Copperhorn','Ore Charge'],['Basalisk','Core Eruption'],['Boulderboo','Rock Roll'],['Gemling','Crystal Wink'],['Cavernox','Cave Collapse'],['Megalith','Stone Titan'],['Atlasaur','World Shaker']],
  shadow:   [['Gloomlet','Shade Touch'],['Murkit','Night Scratch'],['Umbrix','Dark Pulse'],['Noctare','Void Fang'],['Eclipsor','Total Eclipse'],['Duskit','Dusk Dash'],['Whisperbat','Echo Hex'],['Grimtail','Shadow Snare'],['Hollowing','Nightfall'],['Nullwyrm','Endless Dark'],['Dimling','Light Dimming'],['Sneakshade','Slip Away'],['Wispurr','Ghost Glimmer'],['Cloakrow','Cloak Dive'],['Dreadmane','Terror Roar'],['Nightcap','Sleepy Shade'],['Moonmoth','Lunar Veil'],['Vantablade','Dark Slice'],['Abysskin','Fear Pulse'],['Umbraking','Eternal Night']],
  light:    [['Glimmi','Twinkle'],['Lumoth','Flash Dust'],['Halopup','Halo Bark'],['Seraphin','Radiant Beam'],['Solarion','Daybreak'],['Shimmeroo','Gleam Hop'],['Prismite','Rainbow Ray'],['Sunmane','Halo Charge'],['Aurorion','Aurora Burst'],['Starcaller','Heavenlight'],['Glimlet','Bright Blink'],['Dazzlefin','Flash Swim'],['Rayling','Sunbeam Skip'],['Goldwing','Glory Flap'],['Daybringer','Radiant Storm'],['Twinkit','Star Wink'],['Opaline','Prism Guard'],['Halofox','Light Dash'],['Solsticeon','Zenith Ray'],['Luminarch','Dawn Eternal']]
};

const SPECIES = [];
Object.keys(NAMES).forEach((el, e) => NAMES[el].forEach(([name, ability], r) => {
  SPECIES.push({id: el + (r < 5 ? r : 'x' + (r - 5)), el, rarity: r % 5, name, ability, variant: (e * 3 + r * 2) % 6, seed: e * 20 + r});
}));

// odds = chance of each rarity [common..legendary], lvl = level range
const PACKS = [
  {id:'basic',  name:'Meadow Pack',  cards:5,  price:100,  lvl:[1,4],   odds:[75,20,4.4,0.5,0.1], shiny:3,  damaged:14, c:['#9be08a','#3c9a4a']},
  {id:'bronze', name:'Bronze Pack',  cards:6,  price:250,  lvl:[3,8],   odds:[45,40,12,2.5,0.5],  shiny:5,  damaged:10, c:['#e2a672','#9a5a2b']},
  {id:'silver', name:'Silver Pack',  cards:7,  price:600,  lvl:[6,14],  odds:[15,40,36,7.5,1.5],  shiny:8,  damaged:7,  c:['#dfe7ee','#7f93a6']},
  {id:'gold',   name:'Golden Pack',  cards:8,  price:1400, lvl:[12,22], odds:[0,10,55,30,5],      shiny:12, damaged:4,  c:['#ffe17a','#c98f00']},
  {id:'legend', name:'Mythic Pack',  cards:10, price:3500, lvl:[20,35], odds:[0,0,30,50,20],      shiny:20, damaged:1,  c:['#d7a6ff','#5b2bb5']}
];
