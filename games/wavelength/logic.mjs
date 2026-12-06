// games/wavelength/logic.ts
var MIN_PLAYERS = 2;
var MAX_PLAYERS = 12;
var WIN_SCORE = 10;
var COOP_START_CARDS = 7;
var REVEAL_SECONDS = 6;
var ZONE_CENTER = 2.5;
var ZONE_INNER = 7.5;
var ZONE_OUTER = 12.5;
var SPECTRA = [
  { vi: ["N\xF3ng", "L\u1EA1nh"], en: ["Hot", "Cold"], clues: [["l\xF2 nung", "furnace", 3], ["n\u01B0\u1EDBc s\xF4i", "boiling water", 10], ["c\xE0 ph\xEA n\xF3ng", "hot coffee", 24], ["bu\u1ED5i tr\u01B0a h\xE8", "summer noon", 34], ["tr\xE0 \u1EA5m", "warm tea", 44], ["n\u01B0\u1EDBc m\xE1t", "cool water", 66], ["t\u1EE7 l\u1EA1nh", "fridge", 86], ["n\u01B0\u1EDBc \u0111\xE1", "ice", 97]] },
  { vi: ["R\u1EBB", "\u0110\u1EAFt"], en: ["Cheap", "Expensive"], clues: [["k\u1EB9o m\xFAt", "lollipop", 3], ["m\xEC g\xF3i", "instant noodles", 10], ["ch\u1EE3 \u0111\xEAm", "night market", 16], ["c\xE0 ph\xEA v\u1EC9a h\xE8", "street coffee", 24], ["v\xE9 xem phim", "movie ticket", 44], ["\u0111i\u1EC7n tho\u1EA1i t\u1EA7m trung", "mid-range phone", 62], ["xe m\xE1y m\u1EDBi", "new motorbike", 80], ["bi\u1EC7t th\u1EF1", "villa", 99]] },
  { vi: ["Nh\u1ECF", "Kh\u1ED5ng l\u1ED3"], en: ["Tiny", "Huge"], clues: [["h\u1EA1t c\xE1t", "grain of sand", 1], ["con ki\u1EBFn", "ant", 6], ["qu\u1EA3 tr\u1EE9ng", "egg", 15], ["\u0111i\u1EC7n tho\u1EA1i", "phone", 25], ["con ch\xF3", "dog", 42], ["con voi", "elephant", 78], ["t\xF2a nh\xE0", "building", 90], ["tr\xE1i \u0111\u1EA5t", "Earth", 100]] },
  { vi: ["Ch\u1EADm", "Nhanh"], en: ["Slow", "Fast"], clues: [["\u1ED1c s\xEAn", "snail", 3], ["r\xF9a", "turtle", 10], ["\u0111i b\u1ED9", "walking", 30], ["xe \u0111\u1EA1p", "bicycle", 48], ["xe m\xE1y", "motorbike", 64], ["\xF4 t\xF4", "car", 76], ["t\xE0u cao t\u1ED1c", "bullet train", 90], ["\xE1nh s\xE1ng", "light", 100]] },
  { vi: ["Bu\u1ED3n", "Vui"], en: ["Sad", "Happy"], clues: [["\u0111\xE1m tang", "funeral", 3], ["m\u01B0a c\u1EA3 tu\u1EA7n", "a week of rain", 18], ["th\u1EE9 hai", "Monday", 36], ["ng\xE0y th\u01B0\u1EDDng", "an ordinary day", 50], ["cu\u1ED1i tu\u1EA7n", "weekend", 66], ["sinh nh\u1EADt", "birthday", 80], ["tr\xFAng s\u1ED1", "winning the lottery", 95], ["c\u01B0\u1EDBi ng\u01B0\u1EDDi m\xECnh y\xEAu", "marrying your love", 99]] },
  { vi: ["X\u1EA5u", "\u0110\u1EB9p"], en: ["Ugly", "Beautiful"], clues: [["b\xE3i r\xE1c", "landfill", 4], ["nh\xE0 hoang", "abandoned house", 16], ["b\u1EE9c t\u01B0\u1EDDng x\xE1m", "grey wall", 34], ["khu ph\u1ED1 th\u01B0\u1EDDng", "ordinary street", 50], ["v\u01B0\u1EDDn hoa", "flower garden", 70], ["ho\xE0ng h\xF4n bi\u1EC3n", "sea sunset", 86], ["c\u1EF1c quang", "aurora", 95], ["thi\xEAn th\u1EA7n", "angel", 99]] },
  { vi: ["D\u1EC5", "Kh\xF3"], en: ["Easy", "Hard"], clues: [["th\u1EDF", "breathing", 2], ["b\u1EADt \u0111\xE8n", "switching on a light", 8], ["n\u1EA5u m\xEC", "cooking noodles", 22], ["h\u1ECDc \u0111i xe \u0111\u1EA1p", "learning to ride a bike", 44], ["h\u1ECDc ngo\u1EA1i ng\u1EEF", "learning a language", 66], ["ch\u01A1i piano", "playing piano", 78], ["ph\u1EABu thu\u1EADt n\xE3o", "brain surgery", 93], ["l\xEAn sao H\u1ECFa", "going to Mars", 99]] },
  { vi: ["Nguy hi\u1EC3m", "An to\xE0n"], en: ["Dangerous", "Safe"], clues: [["nh\u1EA3y d\xF9 kh\xF4ng d\xF9", "parachuting without a parachute", 1], ["l\u1EEDa ch\xE1y nh\xE0", "house fire", 8], ["leo n\xFAi \u0111\xE1", "rock climbing", 28], ["\u0111i xe m\xE1y", "riding a motorbike", 46], ["\u0111i m\xE1y bay", "flying", 62], ["\u1EDF nh\xE0 xem phim", "watching a movie at home", 84], ["khu ph\u1ED1 y\xEAn t\u0129nh", "quiet neighbourhood", 92], ["k\xE9t s\u1EAFt", "a safe", 99]] },
  { vi: ["B\xECnh th\u01B0\u1EDDng", "K\u1EF3 l\u1EA1"], en: ["Normal", "Weird"], clues: [["\u0103n c\u01A1m", "eating rice", 4], ["\u0111i l\xE0m", "going to work", 12], ["m\u1EB7c \xE1o ng\u01B0\u1EE3c", "wearing a shirt backwards", 34], ["nu\xF4i c\xE1 c\u1EA3nh", "keeping pet fish", 46], ["n\xF3i chuy\u1EC7n v\u1EDBi c\xE2y", "talking to plants", 66], ["m\u1EB7c \u0111\u1ED3 ng\u1EE7 \u0111i ch\u1EE3", "shopping in pyjamas", 78], ["ng\u1EE7 tr\xEAn c\xE2y", "sleeping in a tree", 88], ["ng\u01B0\u1EDDi ngo\xE0i h\xE0nh tinh", "an alien", 99]] },
  { vi: ["Nh\xE0m ch\xE1n", "H\u1EA5p d\u1EABn"], en: ["Boring", "Exciting"], clues: [["ng\u1EAFm t\u01B0\u1EDDng", "watching a wall", 3], ["h\u1ECDp c\u1EA3 ng\xE0y", "all-day meeting", 12], ["\u0111i ch\u1EE3", "grocery shopping", 32], ["xem phim h\xE0i", "watching a comedy", 58], ["\u0111i du l\u1ECBch", "travelling", 74], ["t\xE0u l\u01B0\u1EE3n si\xEAu t\u1ED1c", "roller coaster", 88], ["nh\u1EA3y bungee", "bungee jumping", 94], ["tr\xFAng gi\u1EA3i \u0111\u1ED9c \u0111\u1EAFc", "winning the jackpot", 99]] },
  { vi: ["C\u0169", "M\u1EDBi"], en: ["Old", "New"], clues: [["kim t\u1EF1 th\xE1p", "pyramid", 2], ["s\xE1ch c\u1ED5", "ancient book", 12], ["xe \u0111\u1EA1p c\u0169", "old bicycle", 30], ["\xE1o m\u1EB7c m\u1ED9t n\u0103m", "a year-old shirt", 48], ["\u0111i\u1EC7n tho\u1EA1i n\u0103m ngo\xE1i", "last year's phone", 64], ["gi\xE0y m\u1EDBi mua", "new shoes", 82], ["em b\xE9 s\u01A1 sinh", "newborn baby", 94], ["ph\xE1t minh h\xF4m nay", "today's invention", 99]] },
  { vi: ["Y\u1EBFu", "M\u1EA1nh"], en: ["Weak", "Strong"], clues: [["s\u1EE3i ch\u1EC9", "thread", 3], ["em b\xE9", "baby", 12], ["c\xE0nh c\xE2y kh\xF4", "dry twig", 22], ["ng\u01B0\u1EDDi th\u01B0\u1EDDng", "ordinary person", 50], ["v\u1EADn \u0111\u1ED9ng vi\xEAn", "athlete", 70], ["voi", "elephant", 84], ["si\xEAu nh\xE2n", "superhero", 95], ["n\xFAi l\u1EEDa", "volcano", 99]] },
  { vi: ["T\u1ED1i", "S\xE1ng"], en: ["Dark", "Bright"], clues: [["hang s\xE2u", "deep cave", 2], ["\u0111\xEAm kh\xF4ng tr\u0103ng", "moonless night", 10], ["ph\xF2ng t\u1EAFt \u0111\xE8n", "room with lights off", 24], ["tr\u1EDDi nhi\u1EC1u m\xE2y", "cloudy sky", 46], ["bu\u1ED5i s\xE1ng", "morning", 66], ["tr\u01B0a n\u1EAFng", "sunny noon", 82], ["\u0111\xE8n pha", "floodlight", 92], ["m\u1EB7t tr\u1EDDi", "the sun", 100]] },
  { vi: ["Im l\u1EB7ng", "\u1ED2n \xE0o"], en: ["Quiet", "Loud"], clues: [["th\u01B0 vi\u1EC7n", "library", 4], ["ti\u1EBFng th\xEC th\u1EA7m", "whisper", 14], ["ti\u1EBFng m\u01B0a", "rain", 34], ["qu\xE1n c\xE0 ph\xEA", "caf\xE9", 52], ["ch\u1EE3 s\xE1ng", "morning market", 70], ["c\xF2i xe", "car horn", 84], ["bu\u1ED5i h\xF2a nh\u1EA1c rock", "rock concert", 93], ["ti\u1EBFng s\u1EA5m", "thunder", 99]] },
  { vi: ["Nh\u1EB9", "N\u1EB7ng"], en: ["Light", "Heavy"], clues: [["l\xF4ng v\u0169", "feather", 2], ["t\u1EDD gi\u1EA5y", "sheet of paper", 8], ["qu\u1EA3 t\xE1o", "apple", 22], ["cu\u1ED1n s\xE1ch", "book", 40], ["ba l\xF4 \u0111\u1EA7y", "full backpack", 58], ["bao g\u1EA1o", "sack of rice", 76], ["xe h\u01A1i", "car", 90], ["t\xF2a nh\xE0", "building", 99]] },
  { vi: ["Kh\xF4", "\u01AF\u1EDBt"], en: ["Dry", "Wet"], clues: [["sa m\u1EA1c", "desert", 2], ["b\xE1nh quy", "biscuit", 10], ["kh\u0103n kh\xF4", "dry towel", 22], ["\xE1o \u1EA9m", "damp shirt", 48], ["t\xF3c sau t\u1EAFm", "hair after a shower", 66], ["m\u01B0a r\xE0o", "downpour", 84], ["h\u1ED3 b\u01A1i", "swimming pool", 94], ["\u0111\u1EA1i d\u01B0\u01A1ng", "ocean", 100]] },
  { vi: ["C\u1EE9ng", "M\u1EC1m"], en: ["Hard", "Soft"], clues: [["kim c\u01B0\u01A1ng", "diamond", 2], ["\u0111\xE1", "stone", 8], ["g\u1ED7", "wood", 24], ["b\xE1nh m\xEC c\u0169", "stale bread", 42], ["b\xE1nh m\xEC t\u01B0\u01A1i", "fresh bread", 60], ["g\u1ED1i", "pillow", 80], ["b\xF4ng", "cotton", 92], ["m\xE2y", "cloud", 99]] },
  { vi: ["Th\u1EA5p", "Cao"], en: ["Short", "Tall"], clues: [["n\u1EA5m", "mushroom", 3], ["em b\xE9", "baby", 14], ["c\xE1i gh\u1EBF", "chair", 30], ["ng\u01B0\u1EDDi th\u01B0\u1EDDng", "ordinary person", 50], ["c\u1EA7u th\u1EE7 b\xF3ng r\u1ED5", "basketball player", 68], ["c\xE2y d\u1EEBa", "coconut tree", 82], ["t\xF2a nh\xE0 ch\u1ECDc tr\u1EDDi", "skyscraper", 93], ["n\xFAi Everest", "Mount Everest", 100]] },
  { vi: ["G\u1EA7n", "Xa"], en: ["Near", "Far"], clues: [["b\xE0n tay", "your hand", 2], ["ph\xF2ng b\xEAn", "next room", 12], ["nh\xE0 h\xE0ng x\xF3m", "neighbour's house", 26], ["tr\u01B0\u1EDDng h\u1ECDc", "school", 44], ["th\xE0nh ph\u1ED1 kh\xE1c", "another city", 66], ["n\u01B0\u1EDBc ngo\xE0i", "another country", 82], ["m\u1EB7t tr\u0103ng", "the moon", 94], ["ng\xF4i sao xa", "a distant star", 100]] },
  { vi: ["S\u1EA1ch", "B\u1EA9n"], en: ["Clean", "Dirty"], clues: [["ph\xF2ng m\u1ED5", "operating room", 2], ["n\u01B0\u1EDBc l\u1ECDc", "filtered water", 10], ["\xE1o m\u1EDBi gi\u1EB7t", "freshly washed shirt", 24], ["b\xE0n l\xE0m vi\u1EC7c", "desk", 48], ["gi\xE0y \u0111i m\u01B0a", "shoes after rain", 68], ["chu\u1ED3ng heo", "pig pen", 86], ["b\xE3i r\xE1c", "landfill", 95], ["c\u1ED1ng r\xE3nh", "sewer", 99]] },
  { vi: ["Ngon", "D\u1EDF"], en: ["Tasty", "Gross"], clues: [["ph\u1EDF ngon", "great pho", 4], ["b\xE1nh kem", "cake", 14], ["c\u01A1m nh\xE0", "home cooking", 32], ["m\xEC \u0103n li\u1EC1n", "instant noodles", 52], ["c\u01A1m ngu\u1ED9i", "cold rice", 68], ["s\u1EEFa chua h\u1EBFt h\u1EA1n", "expired yoghurt", 84], ["thu\u1ED1c \u0111\u1EAFng", "bitter medicine", 93], ["r\xE1c th\u1ED1i", "rotten garbage", 100]] },
  { vi: ["Hi\u1EC1n", "D\u1EEF"], en: ["Gentle", "Fierce"], clues: [["th\u1ECF", "rabbit", 4], ["c\u1EEBu", "sheep", 12], ["m\xE8o nh\xE0", "house cat", 30], ["ch\xF3 nh\xE0", "pet dog", 48], ["ch\xF3 gi\u1EEF nh\xE0", "guard dog", 66], ["s\xF3i", "wolf", 80], ["h\u1ED5", "tiger", 90], ["r\u1ED3ng", "dragon", 99]] },
  { vi: ["Nh\xFAt nh\xE1t", "T\xE1o b\u1EA1o"], en: ["Shy", "Bold"], clues: [["tr\u1ED1n sau l\u01B0ng m\u1EB9", "hiding behind mum", 4], ["ng\u1EA1i h\u1ECFi \u0111\u01B0\u1EDDng", "afraid to ask directions", 16], ["n\xF3i nh\u1ECF trong l\u1EDBp", "speaking quietly in class", 34], ["gi\u01A1 tay ph\xE1t bi\u1EC3u", "raising a hand in class", 54], ["h\xE1t karaoke", "karaoke singing", 68], ["thuy\u1EBFt tr\xECnh tr\u01B0\u1EDBc \u0111\xE1m \u0111\xF4ng", "public speaking", 82], ["nh\u1EA3y d\xF9", "skydiving", 92], ["t\u1ECF t\xECnh tr\u01B0\u1EDBc tr\u01B0\u1EDDng", "confessing love at school", 98]] },
  { vi: ["Qu\xEA", "Sang"], en: ["Rustic", "Fancy"], clues: [["nh\xE0 tranh", "thatched hut", 4], ["ch\u1EE3 qu\xEA", "village market", 16], ["qu\xE1n c\u01A1m b\xECnh d\xE2n", "cheap eatery", 34], ["qu\xE1n c\xE0 ph\xEA", "caf\xE9", 52], ["nh\xE0 h\xE0ng \u0111\u1EB9p", "nice restaurant", 68], ["kh\xE1ch s\u1EA1n 5 sao", "five-star hotel", 84], ["du thuy\u1EC1n", "yacht", 93], ["cung \u0111i\u1EC7n", "palace", 99]] },
  { vi: ["\u0110\u01A1n gi\u1EA3n", "Ph\u1EE9c t\u1EA1p"], en: ["Simple", "Complex"], clues: [["b\u1EADt c\xF4ng t\u1EAFc", "flipping a switch", 3], ["pha tr\xE0", "making tea", 14], ["n\u1EA5u c\u01A1m", "cooking rice", 30], ["l\u1EAFp b\xE0n gh\u1EBF", "assembling a table", 50], ["h\u1ECDc l\xE1i xe", "learning to drive", 64], ["l\u1EADp tr\xECnh", "programming", 80], ["ph\u1EABu thu\u1EADt", "surgery", 90], ["t\xE0u v\u0169 tr\u1EE5", "spaceship", 99]] },
  { vi: ["Th\u1EADt", "Gi\u1EA3"], en: ["Real", "Fake"], clues: [["v\xE0ng th\u1EADt", "real gold", 3], ["hoa th\u1EADt", "real flower", 12], ["\u1EA3nh ch\u1EE5p", "photograph", 30], ["tranh v\u1EBD", "painting", 50], ["hoa nh\u1EF1a", "plastic flower", 70], ["\u0111\u1ED3 ch\u01A1i", "toy", 82], ["ti\u1EC1n gi\u1EA3", "counterfeit money", 94], ["\u1EA3o gi\xE1c", "illusion", 99]] },
  { vi: ["T\u1ED1t", "X\u1EA5u"], en: ["Good", "Bad"], clues: [["c\u1EE9u ng\u01B0\u1EDDi", "saving a life", 2], ["gi\xFAp \u0111\u1EE1 b\u1EA1n", "helping a friend", 10], ["l\xE0m b\xE0i t\u1EADp", "doing homework", 28], ["n\xF3i d\u1ED1i nh\u1ECF", "a small lie", 52], ["tr\u1ED9m v\u1EB7t", "petty theft", 72], ["l\u1EEBa \u0111\u1EA3o", "scamming", 86], ["ph\xE1 ho\u1EA1i", "vandalism", 93], ["\xE1c qu\u1EF7", "a demon", 100]] },
  { vi: ["May m\u1EAFn", "Xui x\u1EBBo"], en: ["Lucky", "Unlucky"], clues: [["tr\xFAng \u0111\u1ED9c \u0111\u1EAFc", "winning the jackpot", 2], ["nh\u1EB7t \u0111\u01B0\u1EE3c ti\u1EC1n", "finding money", 12], ["\u0111\u01B0\u1EE3c ngh\u1EC9 h\u1ECDc", "a day off school", 30], ["ng\xE0y b\xECnh th\u01B0\u1EDDng", "an ordinary day", 50], ["k\u1EB9t xe", "traffic jam", 66], ["m\u1EA5t v\xED", "losing your wallet", 80], ["xe h\u1ECFng gi\u1EEFa \u0111\u01B0\u1EDDng", "car breaking down", 90], ["b\u1ECB s\xE9t \u0111\xE1nh", "being struck by lightning", 99]] },
  { vi: ["B\xECnh d\xE2n", "Qu\xFD t\u1ED9c"], en: ["Common", "Royal"], clues: [["c\u01A1m b\u1EE5i", "street rice stall", 4], ["xe \u0111\u1EA1p", "bicycle", 16], ["xe m\xE1y", "motorbike", 34], ["xe h\u01A1i", "car", 54], ["nh\xE0 \u0111\u1EB9p", "nice house", 68], ["bi\u1EC7t th\u1EF1", "villa", 82], ["du thuy\u1EC1n ri\xEAng", "private yacht", 92], ["vua", "a king", 100]] },
  { vi: ["Tr\u1EBB con", "Ng\u01B0\u1EDDi l\u1EDBn"], en: ["Childish", "Mature"], clues: [["kh\xF3c \u0111\xF2i k\u1EB9o", "crying for candy", 3], ["ch\u01A1i \u0111\u1ED3 ch\u01A1i", "playing with toys", 14], ["xem ho\u1EA1t h\xECnh", "watching cartoons", 32], ["ch\u01A1i game", "playing games", 48], ["\u0111i l\xE0m", "having a job", 66], ["nu\xF4i gia \u0111\xECnh", "raising a family", 82], ["l\xE3nh \u0111\u1EA1o c\xF4ng ty", "running a company", 92], ["tri\u1EBFt gia", "a philosopher", 98]] },
  { vi: ["M\u1EDBi l\u1EA1", "Quen thu\u1ED9c"], en: ["Strange", "Familiar"], clues: [["ng\u01B0\u1EDDi ngo\xE0i h\xE0nh tinh", "an alien", 3], ["m\xF3n \u0103n l\u1EA1", "strange food", 16], ["th\xE0nh ph\u1ED1 m\u1EDBi", "a new city", 34], ["b\u1EA1n m\u1EDBi", "a new friend", 50], ["qu\xE1n quen", "favourite caf\xE9", 68], ["nh\xE0 m\xECnh", "your own home", 82], ["m\u1EB9", "mum", 94], ["khu\xF4n m\u1EB7t m\xECnh", "your own face", 99]] },
  { vi: ["R\u1ED9ng r\xE3i", "Ch\u1EADt h\u1EB9p"], en: ["Spacious", "Cramped"], clues: [["s\xE2n v\u1EADn \u0111\u1ED9ng", "stadium", 3], ["c\xE1nh \u0111\u1ED3ng", "a field", 12], ["ph\xF2ng kh\xE1ch", "living room", 32], ["ph\xF2ng ng\u1EE7", "bedroom", 52], ["xe bu\xFDt gi\u1EDD cao \u0111i\u1EC3m", "rush-hour bus", 72], ["t\u1EE7 qu\u1EA7n \xE1o", "a wardrobe", 86], ["h\u1ED9p gi\xE0y", "a shoebox", 94], ["\u1ED1ng h\xFAt", "a straw", 99]] },
  { vi: ["M\u1EC1m m\u1EA1i", "Gai g\xF3c"], en: ["Smooth", "Rough"], clues: [["l\u1EE5a", "silk", 3], ["da em b\xE9", "baby skin", 10], ["m\u1EB7t n\u01B0\u1EDBc y\xEAn", "calm water", 26], ["g\u1ED7 \u0111\xE1nh b\xF3ng", "polished wood", 44], ["gi\u1EA5y nh\xE1m m\u1ECBn", "fine sandpaper", 62], ["v\u1ECF c\xE2y", "tree bark", 78], ["\u0111\xE1 n\xFAi", "mountain rock", 90], ["gi\u1EA5y nh\xE1m th\xF4", "coarse sandpaper", 97]] },
  { vi: ["Trong su\u1ED1t", "\u0110\u1EE5c"], en: ["Clear", "Murky"], clues: [["k\xEDnh", "glass", 3], ["n\u01B0\u1EDBc su\u1ED1i", "spring water", 12], ["n\u01B0\u1EDBc h\u1ED3", "lake water", 34], ["n\u01B0\u1EDBc s\xF4ng", "river water", 54], ["n\u01B0\u1EDBc m\u01B0a \u0111\u1ECDng", "puddle water", 70], ["n\u01B0\u1EDBc ao", "pond water", 84], ["b\xF9n", "mud", 94], ["s\u01B0\u01A1ng m\xF9 d\xE0y", "thick fog", 98]] },
  { vi: ["D\u1ECBu d\xE0ng", "Th\xF4 b\u1EA1o"], en: ["Tender", "Brutal"], clues: [["\xF4m m\u1EB9", "hugging mum", 3], ["vu\u1ED1t ve m\xE8o", "stroking a cat", 12], ["n\u1EAFm tay", "holding hands", 30], ["b\u1EAFt tay", "a handshake", 48], ["\u0111\u1EA5m b\u1ED1c", "boxing", 72], ["\u0111\u1EA5u v\u1EADt", "wrestling", 82], ["b\xE3o", "a storm", 92], ["chi\u1EBFn tranh", "war", 100]] },
  { vi: ["\xCDt", "Nhi\u1EC1u"], en: ["Few", "Many"], clues: [["m\u1ED9t h\u1EA1t c\xE1t", "one grain of sand", 2], ["hai ng\u01B0\u1EDDi", "two people", 12], ["m\u1ED9t l\u1EDBp h\u1ECDc", "a classroom", 36], ["m\u1ED9t \u0111\xE1m \u0111\xF4ng", "a crowd", 58], ["c\u1EA3 th\xE0nh ph\u1ED1", "a whole city", 78], ["sao tr\xEAn tr\u1EDDi", "stars in the sky", 92], ["h\u1EA1t c\xE1t tr\xEAn b\xE3i bi\u1EC3n", "sand on a beach", 97], ["v\xF4 s\u1ED1", "infinity", 100]] },
  { vi: ["Ng\u1EAFn", "D\xE0i"], en: ["Short", "Long"], clues: [["m\u1ED9t gi\xE2y", "one second", 2], ["m\u1ED9t ph\xFAt", "one minute", 10], ["m\u1ED9t b\xE0i h\xE1t", "a song", 28], ["m\u1ED9t b\u1ED9 phim", "a movie", 50], ["m\u1ED9t chuy\u1EBFn bay d\xE0i", "a long flight", 68], ["m\u1ED9t n\u0103m", "a year", 82], ["c\u1EA3 \u0111\u1EDDi ng\u01B0\u1EDDi", "a lifetime", 94], ["v\u0129nh c\u1EEDu", "eternity", 100]] },
  { vi: ["Th\u1EB3ng", "Cong"], en: ["Straight", "Curvy"], clues: [["th\u01B0\u1EDBc k\u1EBB", "a ruler", 2], ["\u0111\u01B0\u1EDDng cao t\u1ED1c", "a highway", 14], ["c\u1ED9t \u0111i\u1EC7n", "a power pole", 26], ["c\xE0nh c\xE2y", "a branch", 48], ["con s\xF4ng", "a river", 66], ["\u0111\u01B0\u1EDDng \u0111\xE8o", "a mountain pass road", 82], ["m\xF3c c\xE2u", "a fish hook", 93], ["v\xF2ng tr\xF2n", "a circle", 99]] },
  { vi: ["Ch\u1EADm ch\u1EA1p", "Nhanh nh\u1EB9n"], en: ["Sluggish", "Agile"], clues: [["\u1ED1c s\xEAn", "snail", 3], ["r\xF9a", "turtle", 10], ["ng\u01B0\u1EDDi m\u1EDBi ng\u1EE7 d\u1EADy", "someone just woken up", 30], ["ng\u01B0\u1EDDi \u0111i b\u1ED9", "a walker", 50], ["v\u1EADn \u0111\u1ED9ng vi\xEAn", "an athlete", 70], ["m\xE8o", "a cat", 82], ["ninja", "a ninja", 92], ["tia ch\u1EDBp", "lightning", 99]] },
  { vi: ["L\u1EA1nh l\xF9ng", "\u1EA4m \xE1p"], en: ["Cold-hearted", "Warm"], clues: [["t\u1EA3ng b\u0103ng", "an iceberg", 3], ["ng\u01B0\u1EDDi l\u1EA1", "a stranger", 20], ["\u0111\u1ED3ng nghi\u1EC7p", "a colleague", 42], ["b\u1EA1n h\u1ECDc", "a classmate", 56], ["b\u1EA1n th\xE2n", "a close friend", 72], ["gia \u0111\xECnh", "family", 86], ["m\u1EB9", "mum", 95], ["m\u1EB7t tr\u1EDDi", "the sun", 99]] },
  { vi: ["V\xF4 d\u1EE5ng", "H\u1EEFu \xEDch"], en: ["Useless", "Useful"], clues: [["\xF4 gi\u1EA5y d\u01B0\u1EDBi m\u01B0a", "paper umbrella in rain", 3], ["\u0111\xE8n pin h\u1EBFt pin", "a dead flashlight", 12], ["c\xE1i mu\u1ED7ng", "a spoon", 38], ["c\xE1i k\xE9o", "scissors", 56], ["\u0111i\u1EC7n tho\u1EA1i", "a phone", 74], ["m\xE1y t\xEDnh", "a computer", 84], ["thu\u1ED1c c\u1EE9u ng\u01B0\u1EDDi", "life-saving medicine", 95], ["n\u01B0\u1EDBc", "water", 99]] },
  { vi: ["D\u1EC5 th\u01B0\u01A1ng", "\u0110\xE1ng s\u1EE3"], en: ["Cute", "Scary"], clues: [["m\xE8o con", "a kitten", 3], ["g\u1EA5u b\xF4ng", "a teddy bear", 10], ["em b\xE9 c\u01B0\u1EDDi", "a smiling baby", 22], ["ch\xF3 con", "a puppy", 34], ["nh\u1EC7n", "a spider", 66], ["r\u1EAFn", "a snake", 78], ["ma", "a ghost", 90], ["qu\xE1i v\u1EADt", "a monster", 99]] },
  { vi: ["B\xECnh y\xEAn", "H\u1ED7n lo\u1EA1n"], en: ["Peaceful", "Chaotic"], clues: [["ng\u1ED3i thi\u1EC1n", "meditating", 3], ["h\u1ED3 y\xEAn t\u0129nh", "a calm lake", 12], ["bu\u1ED5i s\xE1ng ch\u1EE7 nh\u1EADt", "Sunday morning", 30], ["qu\xE1n c\xE0 ph\xEA", "a caf\xE9", 50], ["ch\u1EE3 s\xE1ng", "morning market", 68], ["gi\u1EDD cao \u0111i\u1EC3m", "rush hour", 82], ["b\xE3o", "a storm", 93], ["chi\u1EBFn tranh", "war", 100]] },
  { vi: ["Kh\xF4 khan", "L\xE3ng m\u1EA1n"], en: ["Dry", "Romantic"], clues: [["b\xE1o c\xE1o t\xE0i ch\xEDnh", "a financial report", 3], ["s\xE1ch gi\xE1o khoa", "a textbook", 14], ["tin nh\u1EAFn c\xF4ng vi\u1EC7c", "a work message", 32], ["th\u01B0 tay", "a handwritten letter", 56], ["hoa h\u1ED3ng", "roses", 72], ["b\u1EEFa t\u1ED1i d\u01B0\u1EDBi n\u1EBFn", "a candlelit dinner", 84], ["c\u1EA7u h\xF4n", "a proposal", 94], ["\u0111\xE1m c\u01B0\u1EDBi", "a wedding", 98]] },
  { vi: ["Th\u1EF1c t\u1EBF", "M\u01A1 m\u1ED9ng"], en: ["Practical", "Dreamy"], clues: [["m\xE1y t\xEDnh ti\u1EC1n", "a calculator", 3], ["k\u1EBF ho\u1EA1ch chi ti\xEAu", "a budget plan", 14], ["\u0111i l\xE0m", "going to work", 32], ["du l\u1ECBch", "travelling", 54], ["vi\u1EBFt th\u01A1", "writing poetry", 70], ["ng\u1EAFm sao", "stargazing", 82], ["m\u01A1 l\xE0m phi h\xE0nh gia", "dreaming of being an astronaut", 92], ["gi\u1EA5c m\u01A1", "a dream", 99]] },
  { vi: ["C\u1ED5 \u0111i\u1EC3n", "Hi\u1EC7n \u0111\u1EA1i"], en: ["Classic", "Modern"], clues: [["kim t\u1EF1 th\xE1p", "pyramid", 2], ["\u0111\u1EC1n c\u1ED5", "an ancient temple", 10], ["nh\u1EA1c c\u1ED5 \u0111i\u1EC3n", "classical music", 24], ["s\xE1ch c\u0169", "an old book", 42], ["\u0111i\u1EC7n tho\u1EA1i", "a phone", 68], ["xe \u0111i\u1EC7n", "an electric car", 80], ["robot", "a robot", 92], ["tr\xED tu\u1EC7 nh\xE2n t\u1EA1o", "AI", 98]] },
  { vi: ["Nh\u1EB9 nh\xE0ng", "N\u1EB7ng n\u1EC1"], en: ["Gentle", "Heavy"], clues: [["l\u1EDDi th\xEC th\u1EA7m", "a whisper", 3], ["c\u01A1n gi\xF3 nh\u1EB9", "a light breeze", 14], ["b\xE0i h\xE1t ru", "a lullaby", 28], ["cu\u1ED9c tr\xF2 chuy\u1EC7n", "a conversation", 50], ["tin bu\u1ED3n", "bad news", 70], ["chia tay", "a breakup", 82], ["\u0111\xE1m tang", "a funeral", 93], ["g\xE1nh n\u1EB7ng c\u1EA3 \u0111\u1EDDi", "a lifelong burden", 99]] },
  { vi: ["Trong tr\u1EBBo", "U \xE1m"], en: ["Clear", "Gloomy"], clues: [["b\u1EA7u tr\u1EDDi xanh", "blue sky", 3], ["bu\u1ED5i s\xE1ng n\u1EAFng", "a sunny morning", 14], ["ti\u1EBFng chim", "birdsong", 28], ["tr\u1EDDi nhi\u1EC1u m\xE2y", "cloudy sky", 52], ["m\u01B0a ph\xF9n", "drizzle", 68], ["\u0111\xEAm \u0111\xF4ng", "a winter night", 82], ["nh\xE0 hoang", "an abandoned house", 92], ["ngh\u0129a \u0111\u1ECBa \u0111\xEAm", "a graveyard at night", 99]] },
  { vi: ["Ng\u1ECDt", "\u0110\u1EAFng"], en: ["Sweet", "Bitter"], clues: [["\u0111\u01B0\u1EDDng", "sugar", 2], ["k\u1EB9o", "candy", 8], ["b\xE1nh kem", "cake", 20], ["tr\xE1i c\xE2y ch\xEDn", "ripe fruit", 38], ["tr\xE0", "tea", 58], ["c\xE0 ph\xEA \u0111en", "black coffee", 74], ["thu\u1ED1c", "medicine", 88], ["kh\u1ED5 qua", "bitter melon", 96]] },
  { vi: ["Chua", "Ng\u1ECDt"], en: ["Sour", "Sweet"], clues: [["chanh", "lemon", 2], ["me", "tamarind", 10], ["xo\xE0i xanh", "green mango", 24], ["s\u1EEFa chua", "yoghurt", 44], ["cam", "orange", 60], ["chu\u1ED1i ch\xEDn", "ripe banana", 76], ["m\u1EADt ong", "honey", 90], ["\u0111\u01B0\u1EDDng", "sugar", 99]] },
  { vi: ["Cay", "Nh\u1EA1t"], en: ["Spicy", "Bland"], clues: [["\u1EDBt hi\u1EC3m", "bird chili", 2], ["sa t\u1EBF", "chili oil", 12], ["kim chi", "kimchi", 28], ["c\xE0 ri", "curry", 44], ["c\u01A1m tr\u1EAFng", "plain rice", 68], ["ch\xE1o tr\u1EAFng", "plain porridge", 80], ["n\u01B0\u1EDBc l\u1ECDc", "filtered water", 92], ["b\xE1nh m\xEC kh\xF4ng", "plain bread", 97]] },
  { vi: ["Gi\xF2n", "D\u1EBBo"], en: ["Crispy", "Chewy"], clues: [["b\xE1nh tr\xE1ng n\u01B0\u1EDBng", "grilled rice paper", 3], ["khoai t\xE2y chi\xEAn", "fries", 14], ["b\xE1nh quy", "biscuit", 28], ["b\xE1nh m\xEC", "bread", 48], ["m\xEC", "noodles", 62], ["b\xE1nh mochi", "mochi", 80], ["k\u1EB9o d\u1EBBo", "gummy candy", 90], ["cao su", "rubber", 99]] },
  { vi: ["T\u01B0\u01A1i", "H\xE9o"], en: ["Fresh", "Wilted"], clues: [["rau m\u1EDBi h\xE1i", "freshly picked greens", 3], ["hoa m\u1EDBi n\u1EDF", "a fresh bloom", 12], ["tr\xE1i c\xE2y t\u01B0\u01A1i", "fresh fruit", 24], ["rau \u0111\u1EC3 hai ng\xE0y", "two-day-old greens", 50], ["hoa \u0111\u1EC3 m\u1ED9t tu\u1EA7n", "week-old flowers", 72], ["l\xE1 kh\xF4", "dry leaves", 86], ["rau \xFAa", "yellowed greens", 94], ["hoa kh\xF4", "dried flowers", 98]] },
  { vi: ["\u1ED4n \u0111\u1ECBnh", "B\u1EA5p b\xEAnh"], en: ["Stable", "Shaky"], clues: [["n\xFAi", "a mountain", 2], ["nh\xE0 b\xEA t\xF4ng", "a concrete house", 12], ["b\xE0n g\u1ED7 ch\u1EAFc", "a sturdy table", 28], ["gh\u1EBF nh\u1EF1a", "a plastic chair", 52], ["thang tre", "a bamboo ladder", 70], ["c\u1EA7u treo c\u0169", "an old suspension bridge", 84], ["th\xE1p b\xE0i", "a house of cards", 94], ["\u0111i tr\xEAn d\xE2y", "tightrope walking", 99]] },
  { vi: ["R\xF5 r\xE0ng", "M\u01A1 h\u1ED3"], en: ["Clear", "Vague"], clues: [["bi\u1EC3n b\xE1o", "a road sign", 3], ["h\u01B0\u1EDBng d\u1EABn t\u1EEBng b\u01B0\u1EDBc", "step-by-step instructions", 14], ["tin nh\u1EAFn ng\u1EAFn", "a short message", 34], ["l\u1EDDi h\u1EE9a", "a promise", 54], ["tin \u0111\u1ED3n", "a rumour", 70], ["gi\u1EA5c m\u01A1", "a dream", 84], ["s\u01B0\u01A1ng m\xF9", "fog", 93], ["b\xED \u1EA9n", "a mystery", 99]] },
  { vi: ["Ch\xEDnh x\xE1c", "\u01AF\u1EDBc l\u01B0\u1EE3ng"], en: ["Precise", "Rough"], clues: [["\u0111\u1ED3ng h\u1ED3 nguy\xEAn t\u1EED", "an atomic clock", 2], ["th\u01B0\u1EDBc \u0111o laser", "a laser measure", 10], ["c\xE2n \u0111i\u1EC7n t\u1EED", "digital scales", 24], ["\u0111\u1EBFm b\u1EB1ng tay", "counting by hand", 48], ["\u0111o\xE1n ch\u1EEBng", "a rough guess", 68], ["\u01B0\u1EDBc l\u01B0\u1EE3ng b\u1EB1ng m\u1EAFt", "eyeballing it", 82], ["\u0111o\xE1n m\xF2", "a wild guess", 93], ["tung \u0111\u1ED3ng xu", "flipping a coin", 99]] },
  { vi: ["B\xED m\u1EADt", "C\xF4ng khai"], en: ["Secret", "Public"], clues: [["m\u1EADt kh\u1EA9u", "a password", 2], ["nh\u1EADt k\xFD", "a diary", 12], ["tin nh\u1EAFn ri\xEAng", "a private message", 30], ["chuy\u1EC7n gia \u0111\xECnh", "family matters", 50], ["tin t\u1EE9c", "the news", 72], ["bi\u1EC3n qu\u1EA3ng c\xE1o", "a billboard", 86], ["ph\xE1t s\xF3ng tr\u1EF1c ti\u1EBFp", "a live broadcast", 94], ["m\u1EB7t tr\u1EDDi", "the sun", 99]] },
  { vi: ["Hi\u1EBFm", "Ph\u1ED5 bi\u1EBFn"], en: ["Rare", "Common"], clues: [["kim c\u01B0\u01A1ng", "a diamond", 3], ["hoa anh \u0111\xE0o", "cherry blossom", 18], ["m\xF3n \u0111\u1EB7c s\u1EA3n", "a local specialty", 36], ["c\xE0 ph\xEA", "coffee", 56], ["xe m\xE1y", "a motorbike", 72], ["\u0111i\u1EC7n tho\u1EA1i", "a phone", 84], ["c\u01A1m", "rice", 93], ["kh\xF4ng kh\xED", "air", 100]] },
  { vi: ["\u0110\u1ED9c \u0111\xE1o", "\u0110\u1EA1i tr\xE0"], en: ["Unique", "Mass-market"], clues: [["tranh g\u1ED1c", "an original painting", 3], ["\u0111\u1ED3 th\u1EE7 c\xF4ng", "handmade goods", 16], ["qu\xE1n nh\u1ECF", "a small shop", 36], ["chu\u1ED7i c\xE0 ph\xEA", "a coffee chain", 58], ["si\xEAu th\u1ECB", "a supermarket", 74], ["\u0111\u1ED3 s\u1EA3n xu\u1EA5t h\xE0ng lo\u1EA1t", "mass-produced goods", 86], ["n\u01B0\u1EDBc \u0111\xF3ng chai", "bottled water", 93], ["kh\xF4ng kh\xED", "air", 99]] },
  { vi: ["B\u1ECB \u0111\xE1nh gi\xE1 th\u1EA5p", "B\u1ECB th\u1ED5i ph\u1ED3ng"], en: ["Underrated", "Overrated"], clues: [["qu\xE1n \u0103n ngon \xEDt ng\u01B0\u1EDDi bi\u1EBFt", "a hidden-gem eatery", 4], ["phim hay \xEDt kh\xE1n gi\u1EA3", "a great film few saw", 16], ["ca s\u0129 t\xE0i n\u0103ng ch\u01B0a n\u1ED5i", "a talented unknown singer", 32], ["s\xE1ch b\xE1n ch\u1EA1y", "a bestseller", 56], ["nh\xE0 h\xE0ng n\u1ED5i ti\u1EBFng", "a famous restaurant", 68], ["\u0111i\u1EC7n tho\u1EA1i \u0111\u1EAFt nh\u1EA5t", "the priciest phone", 80], ["qu\u1EA3ng c\xE1o r\u1EA7m r\u1ED9", "a hyped ad campaign", 90], ["tr\xE0o l\u01B0u m\u1EA1ng", "a viral trend", 97]] },
  { vi: ["Gi\u1EA3 t\u01B0\u1EDFng", "Khoa h\u1ECDc vi\u1EC5n t\u01B0\u1EDFng"], en: ["Fantasy", "Sci-Fi"], clues: [["r\u1ED3ng", "a dragon", 3], ["ph\xE9p thu\u1EADt", "magic", 10], ["hi\u1EC7p s\u0129", "a knight", 22], ["l\xE2u \u0111\xE0i", "a castle", 36], ["phi thuy\u1EC1n", "a spaceship", 72], ["robot", "a robot", 84], ["ng\u01B0\u1EDDi ngo\xE0i h\xE0nh tinh", "an alien", 92], ["du h\xE0nh th\u1EDDi gian", "time travel", 98]] },
  { vi: ["B\xE0i bu\u1ED3n", "B\xE0i vui"], en: ["Sad song", "Happy song"], clues: [["b\xE0i h\xE1t chia tay", "a breakup song", 4], ["nh\u1EA1c \u0111\xE1m tang", "funeral music", 10], ["b\xE0i h\xE1t m\u01B0a", "a rainy-day song", 26], ["nh\u1EA1c n\u1EC1n qu\xE1n c\xE0 ph\xEA", "caf\xE9 background music", 50], ["b\xE0i h\xE1t sinh nh\u1EADt", "a birthday song", 74], ["nh\u1EA1c \u0111\xE1m c\u01B0\u1EDBi", "wedding music", 86], ["b\xE0i h\xE1t l\u1EC5 h\u1ED9i", "a festival song", 94], ["nh\u1EA1c c\u1ED5 v\u0169", "a cheering anthem", 98]] },
  { vi: ["B\u1EEBa b\u1ED9n", "G\u1ECDn g\xE0ng"], en: ["Messy", "Neat"], clues: [["ph\xF2ng sau ti\u1EC7c", "a room after a party", 3], ["b\xE0n h\u1ECDc \u0111\u1EA7y gi\u1EA5y", "a desk full of papers", 16], ["t\u1EE7 qu\u1EA7n \xE1o", "a wardrobe", 36], ["ph\xF2ng kh\xE1ch", "a living room", 56], ["b\xE0n l\xE0m vi\u1EC7c", "a work desk", 68], ["kh\xE1ch s\u1EA1n", "a hotel room", 82], ["ph\xF2ng m\u1ED5", "an operating room", 93], ["th\u01B0 vi\u1EC7n", "a library", 97]] },
  { vi: ["T\u1EA1m th\u1EDDi", "V\u0129nh vi\u1EC5n"], en: ["Temporary", "Permanent"], clues: [["m\u1ED9t c\xE1i ch\u1EDBp m\u1EAFt", "a blink", 2], ["c\u01A1n m\u01B0a r\xE0o", "a shower of rain", 12], ["k\u1EF3 ngh\u1EC9", "a holiday", 32], ["h\u1EE3p \u0111\u1ED3ng m\u1ED9t n\u0103m", "a one-year contract", 52], ["ng\xF4i nh\xE0", "a house", 70], ["h\xF4n nh\xE2n", "marriage", 82], ["n\xFAi", "a mountain", 92], ["v\u0129nh c\u1EEDu", "eternity", 100]] },
  { vi: ["Trong nh\xE0", "Ngo\xE0i tr\u1EDDi"], en: ["Indoor", "Outdoor"], clues: [["ph\xF2ng ng\u1EE7", "a bedroom", 3], ["ph\xF2ng kh\xE1ch", "a living room", 12], ["qu\xE1n c\xE0 ph\xEA", "a caf\xE9", 32], ["s\xE2n nh\xE0", "a yard", 54], ["c\xF4ng vi\xEAn", "a park", 70], ["b\xE3i bi\u1EC3n", "a beach", 84], ["r\u1EEBng", "a forest", 93], ["\u0111\u1EC9nh n\xFAi", "a mountaintop", 98]] },
  { vi: ["C\xF4ng vi\u1EC7c", "Ch\u01A1i"], en: ["Work", "Play"], clues: [["h\u1ECDp", "a meeting", 3], ["b\xE1o c\xE1o", "a report", 12], ["l\xE0m b\xE0i t\u1EADp", "homework", 30], ["n\u1EA5u \u0103n", "cooking", 48], ["xem phim", "watching a movie", 64], ["ch\u01A1i game", "playing games", 78], ["\u0111i bi\u1EC3n", "going to the beach", 88], ["ti\u1EC7c sinh nh\u1EADt", "a birthday party", 95]] },
  { vi: ["M\u1EDBi t\u1EADp", "Chuy\xEAn gia"], en: ["Beginner", "Expert"], clues: [["bu\u1ED5i h\u1ECDc \u0111\u1EA7u ti\xEAn", "the first lesson", 3], ["t\u1EADp \u0111i xe \u0111\u1EA1p", "learning to ride a bike", 16], ["h\u1ECDc sinh", "a student", 34], ["nh\xE2n vi\xEAn m\u1EDBi", "a new employee", 50], ["ng\u01B0\u1EDDi c\xF3 kinh nghi\u1EC7m", "an experienced worker", 66], ["hu\u1EA5n luy\u1EC7n vi\xEAn", "a coach", 80], ["b\u1EADc th\u1EA7y", "a master", 92], ["huy\u1EC1n tho\u1EA1i", "a legend", 98]] },
  { vi: ["M\xF3n s\xE1ng", "M\xF3n t\u1ED1i"], en: ["Breakfast food", "Dinner food"], clues: [["b\xE1nh m\xEC tr\u1EE9ng", "egg sandwich", 4], ["ch\xE1o", "porridge", 14], ["ph\u1EDF", "pho", 30], ["c\u01A1m tr\u01B0a", "lunch rice", 50], ["m\xEC x\xE0o", "fried noodles", 64], ["l\u1EA9u", "hotpot", 80], ["b\xEDt t\u1EBFt", "steak", 90], ["ti\u1EC7c t\u1ED1i", "a dinner party", 97]] },
  { vi: ["Th\xE0nh ph\u1ED1", "N\xF4ng th\xF4n"], en: ["City", "Countryside"], clues: [["t\xF2a nh\xE0 ch\u1ECDc tr\u1EDDi", "a skyscraper", 3], ["trung t\xE2m th\u01B0\u01A1ng m\u1EA1i", "a shopping mall", 14], ["khu ph\u1ED1", "a neighbourhood", 34], ["th\u1ECB tr\u1EA5n", "a small town", 54], ["l\xE0ng", "a village", 70], ["c\xE1nh \u0111\u1ED3ng l\xFAa", "rice fields", 84], ["trang tr\u1EA1i", "a farm", 92], ["r\u1EEBng s\xE2u", "deep forest", 98]] },
  { vi: ["M\xF9a h\xE8", "M\xF9a \u0111\xF4ng"], en: ["Summer", "Winter"], clues: [["b\xE3i bi\u1EC3n", "a beach", 3], ["kem", "ice cream", 12], ["\u0111i\u1EC1u h\xF2a", "air conditioning", 26], ["m\xF9a thu", "autumn", 50], ["\xE1o len", "a sweater", 68], ["tuy\u1EBFt", "snow", 86], ["l\xF2 s\u01B0\u1EDFi", "a fireplace", 93], ["b\u1EAFc c\u1EF1c", "the Arctic", 99]] },
  { vi: ["M\u1ED9t m\xECnh", "\u0110\xE1m \u0111\xF4ng"], en: ["Alone", "Crowd"], clues: [["ng\u1ED3i thi\u1EC1n", "meditating", 3], ["\u0111\u1ECDc s\xE1ch m\u1ED9t m\xECnh", "reading alone", 12], ["\u0111i d\u1EA1o", "a walk", 28], ["c\xE0 ph\xEA v\u1EDBi b\u1EA1n", "coffee with a friend", 48], ["b\u1EEFa ti\u1EC7c nh\u1ECF", "a small party", 64], ["ch\u1EE3", "a market", 80], ["s\xE2n v\u1EADn \u0111\u1ED9ng", "a stadium", 92], ["l\u1EC5 h\u1ED9i", "a festival", 98]] },
  { vi: ["Tr\u1EBB", "Gi\xE0"], en: ["Young", "Old"], clues: [["em b\xE9 s\u01A1 sinh", "a newborn", 2], ["tr\u1EBB m\u1EABu gi\xE1o", "a kindergartner", 10], ["h\u1ECDc sinh", "a student", 26], ["sinh vi\xEAn", "a university student", 42], ["ng\u01B0\u1EDDi \u0111i l\xE0m", "a working adult", 58], ["ng\u01B0\u1EDDi trung ni\xEAn", "a middle-aged person", 72], ["\xF4ng b\xE0", "grandparents", 88], ["c\u1EE5 tr\u0103m tu\u1ED5i", "a centenarian", 98]] }
];
function pointsFor(dial, target) {
  const d = Math.abs(dial - target);
  if (d <= ZONE_CENTER) return 4;
  if (d <= ZONE_INNER) return 3;
  if (d <= ZONE_OUTER) return 2;
  return 0;
}
var COOP_CHART = [
  { min: 25, vi: "N\u1ED5 n\xE3o", en: "Insane" },
  { min: 22, vi: "N\xE3o thi\xEAn h\xE0", en: "Galaxy brain" },
  { min: 19, vi: "C\xF9ng m\u1ED9t t\u1EA7n s\u1ED1\u2026", en: "You're on the same\u2026 wavelength" },
  { min: 16, vi: "Th\u1EAFng r\u1ED3i!", en: "You won!" },
  { min: 13, vi: "SU\xDDT N\u1EEEA", en: "So close" },
  { min: 10, vi: "Kh\xF4ng t\u1EC7! C\u0169ng kh\xF4ng gi\u1ECFi", en: "Not bad! Not great, but not bad" },
  { min: 7, vi: "Th\u1ED5i v\xE0o \u0111\xE1y m\xE1y \u0111i", en: "Blow into the bottom of the device" },
  { min: 4, vi: "T\u1EAFt \u0111i b\u1EADt l\u1EA1i th\u1EED xem", en: "Try turning it off and back on again" },
  { min: 0, vi: "Ch\u1EAFc c\u1EAFm \u0111i\u1EC7n ch\u01B0a?", en: "Are you sure it's plugged in?" }
];
function coopResult(score) {
  const row = COOP_CHART.find((r) => score >= r.min) ?? COOP_CHART[COOP_CHART.length - 1];
  return { vi: row.vi, en: row.en };
}
var DEFAULT_CONFIG = { turnSeconds: 60, mode: "teams" };
function createGame(code) {
  return {
    roomCode: code,
    phase: "lobby",
    config: { ...DEFAULT_CONFIG },
    players: [],
    mode: "teams",
    stage: null,
    scores: [0, 0],
    activeTeam: 0,
    psychicId: null,
    psychicPtr: [0, 0],
    spectrumIdx: 0,
    target: 50,
    clueText: "",
    clueBankIdx: null,
    dial: 50,
    readyIds: [],
    lrVotes: {},
    deck: [],
    cardsLeft: 0,
    suddenDeath: false,
    sdGains: [0, 0],
    sdTurns: [false, false],
    rounds: [],
    feed: [],
    winner: null,
    round: 0,
    turnEndsAt: null,
    chat: []
  };
}
function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
var byId = (s, id) => s.players.find((p) => p.id === id);
var connectedPlayers = (s) => s.players.filter((p) => p.connected);
var teamMembers = (s, team) => s.players.filter((p) => s.mode === "coop" ? true : p.team === team);
var clampDial = (v) => Math.max(0, Math.min(100, Math.round(v * 10) / 10));
function pushFeed(s, e) {
  s.feed = [e, ...s.feed].slice(0, 8);
}
function armClock(s, seconds) {
  const sec = seconds ?? s.config.turnSeconds;
  s.turnEndsAt = sec > 0 ? Date.now() + sec * 1e3 : null;
}
var BOT_NAMES = ["An", "B\xECnh", "Chi", "D\u0169ng", "H\xE0", "Kh\xE1nh", "Linh", "Minh", "Ng\u1ECDc", "Ph\xFAc", "Qu\xE2n", "Trang"];
var botSeq = 0;
function addBot(s, rng = Math.random) {
  if (s.players.length >= MAX_PLAYERS) return null;
  const used = new Set(s.players.map((p) => p.name));
  const name = BOT_NAMES.find((n) => !used.has(`Bot ${n}`)) ?? `Bot ${s.players.length + 1}`;
  const bot = {
    id: `bot-${(botSeq++).toString(36)}${Math.floor(rng() * 1e9).toString(36)}${Date.now().toString(36)}`,
    name: `Bot ${name}`,
    isHost: false,
    connected: true,
    team: smallerTeam(s),
    isBot: true
  };
  s.players.push(bot);
  return bot;
}
function removeBot(s, id) {
  const p = s.players.find((x) => x.id === id);
  if (!p || !p.isBot) return false;
  s.players = s.players.filter((x) => x.id !== id);
  return true;
}
function smallerTeam(s) {
  const a = s.players.filter((p) => p.team === 0).length;
  const b = s.players.filter((p) => p.team === 1).length;
  return a <= b ? 0 : 1;
}
function switchTeam(s, player) {
  if (s.phase !== "lobby") return false;
  player.team = player.team === 0 ? 1 : 0;
  return true;
}
function shuffleTeams(s, rng = Math.random) {
  if (s.phase !== "lobby") return false;
  const order = shuffle([...s.players], rng);
  order.forEach((p, i) => {
    p.team = i % 2;
  });
  return true;
}
function startError(s) {
  const n = connectedPlayers(s).length;
  if (n < MIN_PLAYERS) return "needPlayers";
  if (effectiveMode(s) === "teams") {
    const a = s.players.filter((p) => p.team === 0).length;
    const b = s.players.filter((p) => p.team === 1).length;
    if (a < 2 || b < 2) return "needTeams";
  }
  return null;
}
function effectiveMode(s) {
  if (s.players.length < 4) return "coop";
  return s.config.mode;
}
function drawSpectrum(s, rng) {
  if (!s.deck.length) s.deck = shuffle(SPECTRA.map((_, i) => i), rng);
  return s.deck.pop() ?? 0;
}
function openRound(s, rng) {
  s.spectrumIdx = drawSpectrum(s, rng);
  s.target = Math.round((10 + rng() * 80) * 10) / 10;
  const members = teamMembers(s, s.activeTeam);
  const ptr = s.psychicPtr[s.activeTeam] % Math.max(1, members.length);
  s.psychicId = members[ptr]?.id ?? null;
  s.psychicPtr[s.activeTeam] = ptr + 1;
  s.clueText = "";
  s.clueBankIdx = null;
  s.dial = 50;
  s.readyIds = [];
  s.lrVotes = {};
  s.stage = "clue";
  armClock(s);
}
function startGame(s, rng = Math.random) {
  s.mode = effectiveMode(s);
  s.rounds = [];
  s.feed = [];
  s.winner = null;
  s.suddenDeath = false;
  s.sdGains = [0, 0];
  s.sdTurns = [false, false];
  s.round += 1;
  s.phase = "playing";
  s.deck = shuffle(SPECTRA.map((_, i) => i), rng);
  s.psychicPtr = [0, 0];
  if (s.mode === "coop") {
    s.scores = [0, 0];
    s.activeTeam = 0;
    s.cardsLeft = COOP_START_CARDS;
  } else {
    s.scores = [0, 1];
    s.activeTeam = 0;
    s.cardsLeft = 0;
  }
  openRound(s, rng);
}
function endGame(s, winner) {
  s.winner = winner;
  s.phase = "results";
  s.stage = null;
  s.turnEndsAt = null;
  pushFeed(s, { kind: "win", winner });
}
function clueError(s, text) {
  const t = text.trim();
  if (!t) return "empty";
  if (/\d/.test(t)) return "digit";
  const spec = SPECTRA[s.spectrumIdx];
  const low = t.toLowerCase();
  const poles = [...spec.vi, ...spec.en].map((p) => p.toLowerCase());
  if (poles.some((p) => p && low.includes(p))) return "pole";
  return null;
}
function giveClue(s, player, text, bankIdx = null) {
  if (s.phase !== "playing" || s.stage !== "clue") return false;
  if (s.psychicId !== player.id) return false;
  const spec = SPECTRA[s.spectrumIdx];
  let clue = text.trim().slice(0, 60);
  if (bankIdx !== null) {
    const bank = spec.clues[bankIdx];
    if (!bank) return false;
    clue = bank[0];
  } else if (clueError(s, clue)) return false;
  s.clueText = clue;
  s.clueBankIdx = bankIdx;
  s.stage = "guess";
  armClock(s);
  pushFeed(s, { kind: "clue", by: player.id });
  return true;
}
function nearestBankClue(s) {
  const spec = SPECTRA[s.spectrumIdx];
  let best = 0;
  let bestDist = Infinity;
  spec.clues.forEach((c, i) => {
    const d = Math.abs(c[2] - s.target);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}
function guessers(s) {
  return teamMembers(s, s.activeTeam).filter((p) => p.id !== s.psychicId);
}
function setDial(s, player, pos) {
  if (s.phase !== "playing" || s.stage !== "guess") return false;
  if (!guessers(s).some((p) => p.id === player.id)) return false;
  if (!Number.isFinite(pos)) return false;
  s.dial = clampDial(pos);
  return true;
}
function readyDial(s, player, rng = Math.random) {
  if (s.phase !== "playing" || s.stage !== "guess") return false;
  if (!guessers(s).some((p) => p.id === player.id)) return false;
  if (!s.readyIds.includes(player.id)) s.readyIds.push(player.id);
  const pending = guessers(s).filter((p) => p.connected && !s.readyIds.includes(p.id));
  if (pending.length) return true;
  lockDial(s, rng);
  return true;
}
function lockDial(s, rng) {
  if (s.mode === "coop") {
    resolveRound(s, rng);
    return;
  }
  s.stage = "leftright";
  s.lrVotes = {};
  armClock(s);
}
function lrVoters(s) {
  return teamMembers(s, 1 - s.activeTeam);
}
function voteSide(s, player, side, rng = Math.random) {
  if (s.phase !== "playing" || s.stage !== "leftright") return false;
  if (!lrVoters(s).some((p) => p.id === player.id)) return false;
  if (side !== "left" && side !== "right") return false;
  s.lrVotes[player.id] = side;
  const pending = lrVoters(s).filter((p) => p.connected && !s.lrVotes[p.id]);
  if (pending.length) return true;
  resolveRound(s, rng);
  return true;
}
function lrCallOf(s) {
  const votes = lrVoters(s).filter((p) => s.lrVotes[p.id]);
  if (!votes.length) return null;
  const left = votes.filter((p) => s.lrVotes[p.id] === "left").length;
  const right = votes.length - left;
  if (left === right) return s.lrVotes[votes[0].id];
  return left > right ? "left" : "right";
}
function resolveRound(s, rng) {
  const raw = pointsFor(s.dial, s.target);
  const bullseye = raw === 4;
  const points = s.mode === "coop" && bullseye ? 3 : raw;
  const call = s.mode === "coop" ? null : lrCallOf(s);
  const trueSide = s.target < s.dial ? "left" : "right";
  const lrPoint = !bullseye && call !== null && call === trueSide;
  s.scores[s.activeTeam] += points;
  if (lrPoint) s.scores[1 - s.activeTeam] += 1;
  if (s.mode === "coop") {
    s.cardsLeft -= 1;
    if (bullseye) s.cardsLeft += 1;
  }
  const other = 1 - s.activeTeam;
  const catchUp = s.mode === "teams" && bullseye && s.scores[s.activeTeam] < s.scores[other];
  s.rounds.push({
    spectrumIdx: s.spectrumIdx,
    psychicId: s.psychicId ?? "",
    activeTeam: s.activeTeam,
    clueText: s.clueText,
    clueBankIdx: s.clueBankIdx,
    target: s.target,
    dial: s.dial,
    points,
    lrCall: call,
    lrPoint,
    catchUp
  });
  pushFeed(s, { kind: "reveal", by: s.psychicId ?? void 0, points, lrPoint });
  s.stage = "reveal";
  armClock(s, REVEAL_SECONDS);
}
function nextRound(s, rng = Math.random) {
  if (s.phase !== "playing" || s.stage !== "reveal") return;
  const last = s.rounds[s.rounds.length - 1];
  if (s.mode === "coop") {
    if (s.cardsLeft <= 0) {
      endGame(s, null);
      return;
    }
    openRound(s, rng);
    return;
  }
  const [a, b] = s.scores;
  const other = 1 - s.activeTeam;
  if (s.suddenDeath) {
    s.sdGains[s.activeTeam] += last?.points ?? 0;
    s.sdGains[other] += last?.lrPoint ? 1 : 0;
    s.sdTurns[s.activeTeam] = true;
    if (s.sdTurns[0] && s.sdTurns[1]) {
      if (s.sdGains[0] !== s.sdGains[1]) {
        endGame(s, s.sdGains[0] > s.sdGains[1] ? 0 : 1);
        return;
      }
      s.sdGains = [0, 0];
      s.sdTurns = [false, false];
    }
    s.activeTeam = other;
    openRound(s, rng);
    return;
  }
  if (a >= WIN_SCORE || b >= WIN_SCORE) {
    if (a === b) {
      s.suddenDeath = true;
      s.sdGains = [0, 0];
      s.sdTurns = [false, false];
      s.activeTeam = other;
      openRound(s, rng);
      return;
    }
    endGame(s, a > b ? 0 : 1);
    return;
  }
  if (!last?.catchUp) s.activeTeam = 1 - s.activeTeam;
  openRound(s, rng);
}
function skipReveal(s, player, rng = Math.random) {
  if (s.phase !== "playing" || s.stage !== "reveal") return false;
  if (player.id !== s.psychicId && !player.isHost) return false;
  nextRound(s, rng);
  return true;
}
function markReady(s, playerId, rng = Math.random) {
  const p = byId(s, playerId);
  if (!p) return;
  if (s.stage === "guess") readyDial(s, p, rng);
  else if (s.stage === "leftright") {
    const pending = lrVoters(s).filter((x) => x.connected && !s.lrVotes[x.id]);
    if (!pending.length) resolveRound(s, rng);
  }
}
function autoStep(s, rng = Math.random) {
  if (s.phase !== "playing" || !s.stage) return;
  switch (s.stage) {
    case "clue": {
      const psychic = byId(s, s.psychicId);
      if (psychic) giveClue(s, psychic, "", nearestBankClue(s));
      return;
    }
    case "guess":
      lockDial(s, rng);
      return;
    case "leftright":
      resolveRound(s, rng);
      return;
    case "reveal":
      nextRound(s, rng);
      return;
  }
}
function publicState(s) {
  const revealed = s.stage === "reveal" || s.phase === "results";
  const last = s.rounds[s.rounds.length - 1];
  return {
    roomCode: s.roomCode,
    phase: s.phase,
    config: s.config,
    mode: s.mode,
    stage: s.stage,
    scores: s.scores,
    activeTeam: s.activeTeam,
    psychicId: s.psychicId,
    spectrumIdx: s.spectrumIdx,
    clueText: s.clueText,
    clueBankIdx: s.clueBankIdx,
    dial: s.dial,
    readyIds: s.readyIds,
    lrVotedIds: Object.keys(s.lrVotes),
    cardsLeft: s.cardsLeft,
    suddenDeath: s.suddenDeath,
    sdGains: s.sdGains,
    sdTurns: s.sdTurns,
    /** The just-revealed round (target included) during reveal/results. */
    reveal: revealed && last ? last : null,
    rounds: s.rounds,
    feed: s.feed,
    winner: s.winner,
    round: s.round,
    turnEndsAt: s.turnEndsAt,
    chat: s.chat,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar ?? null,
      isHost: p.isHost,
      connected: p.connected,
      team: p.team,
      isBot: !!p.isBot
    }))
  };
}
function psychicSilenced(s, playerId) {
  return s.phase === "playing" && s.stage !== null && s.stage !== "reveal" && s.psychicId === playerId;
}
function privateState(s, me) {
  return {
    /** Only the Psychic ever receives the target, and only while the
     *  round is live (the reveal makes it public for everyone). */
    target: s.phase === "playing" && s.psychicId === me.id && s.stage !== "reveal" ? s.target : null,
    myTeam: me.team
  };
}
export {
  BOT_NAMES,
  COOP_CHART,
  COOP_START_CARDS,
  DEFAULT_CONFIG,
  MAX_PLAYERS,
  MIN_PLAYERS,
  REVEAL_SECONDS,
  SPECTRA,
  WIN_SCORE,
  ZONE_CENTER,
  ZONE_INNER,
  ZONE_OUTER,
  addBot,
  autoStep,
  clueError,
  coopResult,
  createGame,
  effectiveMode,
  giveClue,
  markReady,
  nearestBankClue,
  nextRound,
  pointsFor,
  privateState,
  psychicSilenced,
  publicState,
  readyDial,
  removeBot,
  setDial,
  shuffle,
  shuffleTeams,
  skipReveal,
  smallerTeam,
  startError,
  startGame,
  switchTeam,
  voteSide
};
