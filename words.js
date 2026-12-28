// В каждой теме три авторские подборки: обычные, редкие, легендарные.
const themes = [
  ['Космос',
    `sky air ray dust axis dusk dawn east west pole ring halo void vast high deep
     comet orbit lunar solar flare light night earth venus pluto phase alien
     meteor nebula cosmos zodiac crater cosmic saturn rocket planet sunspot
     orbital eclipse horizon gravity neutron shuttle capsule asteroid skylight
     twilight daylight moonbeam sunlight moonrise sunbeam solstice equinox`,
    `sun luna mars nova atlas aurora galaxy stellar sunrise sunset rainbow
     skyward moonshot space stardust midnight`,
    `star moon universe infinity`],
  ['Стихии',
    `ash fog dew wet dry hot chill mist haze gust thaw cool cold warm mild wild
     windy snowy rainy sunny blaze ember smoky spark flash frost heat
     breeze cloudy frozen shower drizzle tornado cyclone tempest blizzard
     wildfire snowfall snowball raindrop downpour overcast windmill
     weather climate current voltage thermal burning glowing freezing`,
    `ice snow fire wind rain storm flame shadow thunder heatwave sunshine electric`,
    `cloud`],
  ['Океан',
    `bay fin wetland salt surf foam tide sail bluefin ship boat port pier
     lake pond reef pool dive beach shore spray coral creek coast delta scuba
     shark squid whale trout shell island lagoon sailor anchor marina pirate splash
     ripple harbor voyage seagull dolphin penguin octopus iceberg mermaid seaside
     tsunami sailboat seahorse starfish shipyard lifeboat offshore fountain`,
    `sea aqua fish water wave river ocean stream paradise`,
    ``],
  ['Дикая природа',
    `oak elm hay log mud hill rock sand moss cave pine peak wood land path fern
     grass maple birch cedar field trail ridge cliff grove oasis dunes swamp woods
     canyon summit jungle valley desert meadow bamboo garden timber branch spruce
     volcano mountain woodland hillside highland lowland pasture prairie orchard
     vineyard outdoors campfire campsite wildlife scenery`,
    `tree leaf stone forest nature wildwood`,
    ``],
  ['Звери и птицы',
    `ant bee bat bug cow cub dog elk hen pig pet pup ram rat yak ape fly fur paw
     bird duck deer frog goat hare lamb lynx mole seal swan crab crow dove hawk
     koala zebra horse mouse moose otter rhino sheep snake gecko sloth puppy
     camel eagle raven robin stork heron goose finch bison llama lemur perch
     parrot kitten rabbit donkey ferret lizard spider monkey turtle badger beaver
     beetle jaguar cougar falcon weasel walrus mantis hornet canary salmon
     cheetah leopard panther buffalo giraffe gorilla raccoon hamster sparrow cricket
     gazelle peacock pelican ostrich flamingo elephant kangaroo hedgehog chipmunk
     reindeer squirrel tortoise mongoose ladybug honeybee goldfish wildcat`,
    `owl bear lion wolf kitty bunny tiger panda bluebird firefly`,
    `fox cat`],
  ['Цветы и ароматы',
    `bud ivy stem lily iris herb root seed vine bush bloom flora petal tulip daisy
     basil thyme spice clove lilac poppy lotus peach blossom violet orchid cactus
     laurel ginger citrus pollen almond cotton saffron perfume vanilla
     jasmine lavender rosemary magnolia marigold gardenia hibiscus bluebell
     mushroom shamrock garland bouquet cinnamon`,
    `rose mint cherry clover flower flourish`,
    ``],
  ['Цвет и блеск',
    `tan dye hue ink dark glow lime teal navy gray cyan rust plum shade ivory amber olive
     brown azure peachy beige indigo yellow purple orange scarlet crimson maroon
     magenta bronze copper steel metal iron opal quartz marble granite pebble
     fossil mineral pigment glitter shimmer sparkle glossy velvet gradient palette
     obsidian gemstone metallic charcoal graphite polished`,
    `red blue gold pink jade ruby pearl neon green black white silver crystal
     emerald sapphire platinum titanium`,
    `diamond`],
  ['Стиль и мода',
    `hat cap tie bow bag pin zip belt boot silk lace coat suit ringlet sock heel
     dress skirt shirt pants jeans denim satin scarf glove watch boots shoes charm
     crown jewel braid beard blush gloss trend chic jacket button pocket zipper
     outfit fabric ribbon collar hoodie sneaker costume vintage elegant classic
     casual runway glamour stylish necklace bracelet earrings makeup lipstick
     wardrobe boutique cashmere backpack sneakers tailored seamless graceful`,
    `style royal fashion gorgeous designer`,
    `premium luxury beauty`],
  ['Чувства',
    `joy fun shy hug awe sad calm glad kind pure true dear hope wish kiss soft
     nice bold cute cozy trust smile laugh peace brave sweet proud lucky
     mood tears bliss glory faith grace happy angry worry funny gentle tender
     wonder desire delight thrill spirit passion courage harmony comfort
     respect cherish feeling inspire kindness patience thankful peaceful
     friendly carefree cheerful positive surprise devotion sympathy grateful
     laughter pristine curious playful radiant sincere precious`,
    `soul adore dream angel lovely romance beloved romantic fearless freedom forever`,
    `love heart`],
  ['Мифы и магия',
    `imp elf rune wand spell fairy witch curse myth tale mythic priest sacred
     temple castle wizard knight oracle goblin giant potion sword shield armor
     dagger archer hunter dwarf noble throne prince palace empire goddess
     warrior guardian kingdom phantom vampire monster fortune miracle mystery
     destiny ancient werewolf folklore sorcery enchant sentinel`,
    `ace hero queen ghost magic phoenix ninja princess legend unicorn treasure
     fantasy immortal champion`,
    `king god dragon`],
  ['Игры и победы',
    `win aim hit run tag toy die gem map pad box deck dice move jump boss loot race
     clan team zone rank card ball duel hunt maze quest level score skill boost
     bonus speed token prize arena guild chess poker bingo check match round
     dodge power spawn combo badge medal puzzle battle arcade action lobby racing
     weapon sniper ranger healer avatar start finish streak trophy league replay
     tactics console fighter upgrade dungeon respawn sandbox mission payload
     defense offense strategy joystick gameplay comeback breakout showdown
     teammate wildcard training knockout hardcore practice`,
    `play gamer esports streamer jackpot legends player winner victory ultimate
     infinite survival`,
    `game games gaming online`],
  ['Цифровой мир',
    `bit app web net bot dev chip disk file link host node data tech cache stack
     logic script input query debug patch build login modem cable proxy router
     binary cursor buffer folder format output string object matrix sensor
     laptop screen tablet update backup signal switch upload search filter
     domain engine memory system portal module plugin client socket mobile
     device cipher kernel vector packet browser network machine monitor program
     desktop software hardware database terminal password wireless download
     computer protocol function platform compiler robotics firewall privacy
     storage pattern access keyboard`,
    `byte code pixel robot cyber smart future quantum coding server virtual
     hacker digital security`,
    `internet`],
  ['Деньги и дело',
    `pay buy bid tax fee job bank loan rent sale deal earn cost fund bill rich
     cash shop cart sold bond rate coin save price goods trade store stock value
     offer order brand owner buyer share asset profit budget broker invest wallet
     income vendor retail credit reward saving dollar wealth payout seller coupon
     demand supply margin equity balance economy auction startup founder manager
     company capital deposit invoice banking payment account revenue savings
     investor currency discount merchant shipping property paycheck dividend
     contract commerce purchase earnings interest partners industry employer
     economic lifetime`,
    `golden million wealthy success valuable market finance trading exchange`,
    `money gift crypto bitcoin business vip`],
  ['Музыка и сцена',
    `mic rap jam gig fan band song tune beat drum bass note horn jazz solo harp
     duet bell choir chord dance piano flute synth sound stage swing blues opera
     organ audio track album remix tempo radio vinyl disco vocal rhythm guitar
     singer artist melody record anthem violin chorus lyrics lounge stereo sample
     techno dancer concert trumpet drummer acoustic musical symphony musician
     speaker audience applause ballroom bassline encore`,
    `pop echo voice party favorite studio playlist festival`,
    `music`],
  ['Искусство и кино',
    `pen oil wax clay line lens film draw edit shot pose show playbill
     frame paint brush print image photo scene movie actor drama comic story
     novel paper mural sketch camera poster writer author canvas poetry series
     comedy motion cartoon theater picture artwork collage gallery graphic
     painter drawing texture acrylic portrait snapshot painting director animated
     premiere magazine headline sculptor backdrop exposure`,
    `video media vision creator pictures graphics cinema creative original`,
    `art design`],
  ['Еда и сладости',
    `tea pie bun egg nut fig pea rye oat ham dip bar cake milk rice corn soup
     bean pear kiwi meat beef soda roll taco pizza grape melon bread toast cream
     sugar syrup juice cocoa pasta snack salad fruit lemon berry mango chili roast
     steak sauce donut fries bacon latte burger butter muffin waffle cookie
     cheese banana carrot tomato pepper potato yogurt peanut noodle pickle garlic
     coconut pancake popcorn caramel biscuit dessert cupcake noodles pumpkin
     apricot avocado spinach pudding ketchup sandwich broccoli smoothie espresso
     hazelnut omelette lemonade tropical chestnut homemade`,
    `apple candy honey brownie coffee`,
    ``],
  ['Спорт и движение',
    `gym ski fit jog hop lap netball goal kick pass golf bike ride hike swim
     spin lift gear push yoga pace coach court climb skate sprint boxer
     sport rider punch speedway runner tennis soccer hockey karate boxing cycling
     workout stadium surfing athlete skating bicycle running baseball swimming
     climbing downhill distance strength marathon exercise airborne`,
    `fast sports extreme unbeaten fitness football`,
    ``],
  ['Путешествия',
    `car jet van bus cab way road trip tour town city eastward westward rail taxi
     flight train plane drive route mapmaker hotel villa lodge motel guide pilot
     wheel motor ferry truck cruise bridge street driver resort camper ticket
     launch transit journey railway station village airport tourist highway
     compass getaway explore luggage scooter traffic skyline caravan passport
     traveler vacation airplane downtown crossing frontier overseas sailing
     landmark motorway`,
    `north south world global voyager travel explorer`,
    ``],
  ['Дом и уют',
    `bed key rug cup pot lid pan mat arch door room desk lamp vase wall bath roof
     nest yard flat loft sofa seat woodwork fence chair shelf house candle
     cabin table floor couch towel clock spoon plate glass porch patio pillow
     closet mirror window basket teapot bottle kettle drawer carpet blanket
     kitchen bedroom cottage balcony mansion hallway cushion shelter chimney
     backyard bathroom curtains doorstep envelope workshop armchair umbrella
     notebook bookcase cupboard interior`,
    `home family friends together`,
    ``],
  ['Время и сезоны',
    `day age era now ago then late soon past next noon hour week year date
     early today month daily timer break later cycle season moment minute second
     spring autumn winter summer always weekly decade yearly before after
     morning evening weekend tonight daytime holiday century present tomorrow
     calendar birthday timeless eternal seasonal schedule`,
    `time memories eternity`,
    ``],
  ['Общение и люди',
    `hey pal bro sis kid boy gal guy girl lady mate chat talk call post news mail
     word name club crew guest hello buddy group human smiley crowd tribe squad
     model youth adult child friend sister mother father couple people public
     member person leader worker brother partner message meeting welcome contact
     profile comment stranger neighbor nickname follower reaction everyone
     language personal greeting teamwork`,
    `chatroom popular famous society private social channel official support`,
    `username`],
  ['Знания и открытия',
    `lab sum top tip ask why how yes one two ten six zero math test book read
     page fact idea mind clue plan list rule wise learn study brain class skillful
     proof truth focus point school lesson answer reason theory wisdom method
     magnet oxygen atom matter carbon liquid science teacher student library
     history biology physics formula insight concept academy scholar research
     solution question geometry learning equation textbook engineer discover
     thinking literacy progress inventor creation`,
    `zen mindful master expert clever energy genius`,
    ``],
];

const labels = ['Обычное', 'Редкое', 'Легендарное'];
// Надбавка в сотых монеты, без базовой цены за длину.
const bonuses = {
  3: [1000, 2500, 6000],
  4: [400, 1200, 4000],
  longer: [200, 800, 3000],
};
const index = new Map();
const byLength = new Map();
const empty = Object.freeze([]);

for (const [category, ...tiers] of themes) {
  tiers.forEach((text, i) => {
    for (const word of text.match(/\S+/g) ?? []) {
      if (!/^[a-z]{3,8}$/.test(word) || index.has(word)) {
        throw new Error(`Проверьте слово в словаре: ${word}`);
      }
      const bonus = (bonuses[word.length] ?? bonuses.longer)[i];
      index.set(word, Object.freeze({ tier: i + 1, label: labels[i], category, bonus }));
      if (!byLength.has(word.length)) byLength.set(word.length, []);
      byLength.get(word.length).push(word);
    }
  });
}
for (const words of byLength.values()) Object.freeze(words.sort());

export const WORD_COUNT = index.size;
export const WORD_CATEGORIES = Object.freeze(themes.map(([category,...tiers]) => Object.freeze({
  category,
  words: Object.freeze(tiers.reverse().flatMap(text => (text.match(/\S+/g) ?? []).sort())),
})));

export function wordsFor(length) {
  return byLength.get(length) ?? empty;
}

export function wordInfo(name) {
  if (typeof name !== 'string') return null;
  const word = name.trim().replace(/^@/, '');
  if (!/^[a-zA-Z]{3,8}$/.test(word)) return null;
  return index.get(word.toLowerCase()) ?? null;
}
