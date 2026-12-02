export const boothCategories = ['Food & Drinks', 'Art & Crafts', 'Fashion & Accessories', 'Books', 'Toys & Collectibles', 'Flowers', 'Games', 'Services', 'Mixed'] as const;

const loversLaneBooths = [
  { name: 'Kreation', description: 'Handmade pins, preloved clothes, and bead and crochet keychains', category: 'Mixed', url: 'https://www.facebook.com/kreationphh/' },
  { name: 'TheSku11gheisty Arts', description: 'Stickers', category: 'Art & Crafts', url: 'https://www.instagram.com/skullyscorpion/' },
  { name: 'Petal Palace', description: 'Bouquets', category: 'Flowers', url: 'https://www.facebook.com/profile.php?id=61570442653162' },
  { name: 'Kuromixx Plushie', description: 'Plushies', category: 'Toys & Collectibles', url: 'https://www.facebook.com/kuromixx.skulls/' },
  { name: 'K-Wrap Express', description: 'Samgy Bites', category: 'Food & Drinks', url: 'https://www.facebook.com/profile.php?id=61596619540564' },
  { name: 'hakmandu’s collectives', description: 'Hot Wheels and die-cast collectibles', category: 'Toys & Collectibles', url: 'https://www.facebook.com/HakmanduCollectives/' },
  { name: 'sugar snap', description: 'Cookies', category: 'Food & Drinks', url: 'https://www.facebook.com/profile.php?id=61578996563254' },
  { name: 'bes burger', description: 'Burgers, fries, nachos, and hotdogs', category: 'Food & Drinks', url: 'https://www.facebook.com/bes.burger.7/' },
  { name: 'bejeweledshop', description: 'Anik-anik', category: 'Mixed', url: 'https://www.facebook.com/profile.php?id=100092471121568' },
  { name: 'Luntian Thrift', description: 'Thrift and preloved clothing', category: 'Fashion & Accessories', url: 'https://www.instagram.com/luntian.thrift/' },
  { name: 'Hale’s Shop', description: 'Mango sticky rice, buko pandan, tapioca, keychains, mirrors, and flowers', category: 'Mixed', url: 'https://www.facebook.com/share/p/1ErVhdUoMP/' },
  { name: 'Sketch to pin', description: 'Pins', category: 'Art & Crafts', url: 'https://www.facebook.com/sketchtopinportraits' },
  { name: 'Created Berries', description: 'Handmade flower bouquets', category: 'Flowers', url: 'https://www.facebook.com/officialcreatedberries/' },
  { name: 'Circe’s Library', description: 'Books', category: 'Books', url: 'https://www.facebook.com/profile.php?id=61564689112868' },
  { name: 'Kape Tayo Boi', description: 'Coffee', category: 'Food & Drinks', url: 'https://www.facebook.com/profile.php?id=61586985969966' },
  { name: 'Sweet Lavah', description: 'Bakery', category: 'Food & Drinks', url: 'https://www.facebook.com/SweetLavah1218/' },
  { name: 'alab iskolar', description: 'University Laces', category: 'Fashion & Accessories', url: 'https://www.facebook.com/profile.php?id=61573914302325' },
  { name: 'sketchworks', description: 'Sketches', category: 'Art & Crafts', url: 'https://www.facebook.com/profile.php?id=61575374994511' },
  { name: 'twisted crafts', description: 'Handmade flower bouquets', category: 'Flowers', url: 'https://www.facebook.com/profile.php?id=61591664291651' },
  { name: 'BulSU Bound Tails', description: 'Stickers, keychains, and hairclips', category: 'Art & Crafts', url: 'https://www.facebook.com/bulsuboundtails' },
  { name: 'Chicken Eleven', description: 'Chicken', category: 'Food & Drinks', url: 'https://www.facebook.com/chickenelevenPH' },
  { name: 'Happy Haus Donuts', description: 'Donuts', category: 'Food & Drinks', url: 'https://www.facebook.com/HappyHausDonutsOfficial' },
  { name: 'Stem & Style', description: 'Bouquets and keychains', category: 'Flowers', url: 'https://www.facebook.com/profile.php?id=61577921414526' },
  { name: 'Jawbreaker PH', description: 'Sausage', category: 'Food & Drinks', url: 'https://www.facebook.com/profile.php?id=61573736468089' },
  { name: 'Frozen Yogurty', description: 'Frozen yogurt', category: 'Food & Drinks', url: '' },
  { name: 'Ruthiecakes', description: 'Cakes and frozen yogurt', category: 'Food & Drinks', url: 'https://www.facebook.com/ruthiecakesdelights' },
  { name: 'Chicken Shawarma', description: 'Shawarma', category: 'Food & Drinks', url: '' },
  { name: 'Mesa Rice Meals', description: 'Rice meals', category: 'Food & Drinks', url: '' },
  { name: 'Crave Daily', description: 'Tusok-tusok and combo meals', category: 'Food & Drinks', url: 'https://www.facebook.com/profile.php?id=61583880726194' },
  { name: 'CRZ Fan Merch', description: 'Stickers, pins, bracelets, and keychains', category: 'Mixed', url: '' },
  { name: 'The Petit Baker', description: 'Cakes and pastries', category: 'Food & Drinks', url: 'https://www.facebook.com/thepetitbaker' },
  { name: 'Alteya Jewelry', description: 'Jewelry', category: 'Fashion & Accessories', url: 'https://www.facebook.com/alteya.hikaw.atbp' },
  { name: 'One Piece Collections', description: 'One Piece collectibles', category: 'Toys & Collectibles', url: '' },
  { name: 'Ayeka Perfume', description: 'Perfume', category: 'Fashion & Accessories', url: 'https://www.facebook.com/profile.php?id=61593126512309' },
  { name: 'Dave’s Keychain', description: 'Keychains, bracelets, toys, wallets, and stickers', category: 'Mixed', url: '' },
  { name: 'Victoria’s Treasure Box', description: 'Pins, figures, keychains, plushies, and fidget toys', category: 'Toys & Collectibles', url: '' },
  { name: 'Fabbie', description: 'Fidget toys', category: 'Toys & Collectibles', url: 'https://www.facebook.com/profile.php?id=61580214023019' },
  { name: 'Gotyme', description: 'Banking', category: 'Services', url: 'https://www.facebook.com/GoTymeBank' },
  { name: 'Chinabank', description: 'Banking', category: 'Services', url: 'https://www.facebook.com/chinabank.ph' },
  { name: 'Buscopan', description: 'Medicine', category: 'Mixed', url: 'https://www.facebook.com/BuscopanPH' },
  { name: 'Tanginess Frozen Yogurt', description: 'Frozen yogurt and Dubai chewy cookies', category: 'Food & Drinks', url: 'https://www.facebook.com/TanginessMalolos' },
] as const;

const pimentelBooths = [
  { name: 'Nursing Jeopardy', description: 'Minigame', category: 'Games', url: 'https://www.facebook.com/profile.php?id=61591587331259' },
  { name: 'CRUMPL', description: 'Squishies and slimes', category: 'Toys & Collectibles', url: 'https://www.facebook.com/profile.php?id=61552913007532' },
  { name: 'LIZ QUEN I have a bite?', description: 'Minigame', category: 'Games', url: '' },
  { name: 'JaDine', description: 'Minigame', category: 'Games', url: '' },
  { name: 'Jesam Sexy Love', description: 'Minigame', category: 'Games', url: '' },
  { name: 'Special Mango and Coffee Tapioca', description: 'Mango and coffee tapioca', category: 'Food & Drinks', url: '' },
  { name: 'Focus & Snap Studio', description: 'Photobooth', category: 'Services', url: 'https://www.facebook.com/focusandsnap' },
  { name: 'Pacemaker All-Stars', description: 'Dance', category: 'Mixed', url: 'https://www.facebook.com/PMASCON' },
  { name: 'The Nurses’ Notes', description: 'Publication', category: 'Mixed', url: 'https://www.facebook.com/TheNursesNotesPublication' },
  { name: 'Talk N’ Text', description: 'SIM cards', category: 'Services', url: '' },
] as const;

const cbeaBooths = [
  { name: 'Thirdy’s Shawarma', description: 'Shawarma', category: 'Food & Drinks', url: 'https://www.facebook.com/thirdysshawarma' },
  { name: 'Zaprella', description: 'Umbrellas', category: 'Fashion & Accessories', url: 'https://www.facebook.com/profile.php?id=61580703242087' },
  { name: 'Sévoria', description: 'Jewelry', category: 'Fashion & Accessories', url: 'https://www.facebook.com/profile.php?id=61576235070509' },
  { name: 'Carve Diem', description: 'Carves and keychains', category: 'Art & Crafts', url: 'https://www.facebook.com/profile.php?id=61576281390549' },
  { name: 'relish captures', description: 'Photobooth', category: 'Services', url: 'https://www.facebook.com/profile.php?id=61592593896232' },
  { name: 'Snapshoot 2.0', description: 'Photobooth', category: 'Services', url: 'https://www.facebook.com/profile.php?id=61565699164546' },
  { name: 'Kan2b Tuhugan', description: 'Tusok-tusok', category: 'Food & Drinks', url: 'https://www.facebook.com/profile.php?id=61591250917550' },
  { name: 'Crushée', description: 'Ice scramble', category: 'Food & Drinks', url: 'https://www.facebook.com/crushee.ph' },
  { name: 'Dust n Drizzle', description: 'Ice cream', category: 'Food & Drinks', url: 'https://www.facebook.com/profile.php?id=61587017468418' },
  { name: 'Mokies', description: 'Cookies', category: 'Food & Drinks', url: 'https://www.facebook.com/profile.php?id=61576014185014' },
  { name: 'SpotFix', description: 'Stain remover', category: 'Mixed', url: 'https://www.facebook.com/profile.php?id=61591392682851' },
  { name: 'Dipped & Sipped', description: 'Chips', category: 'Food & Drinks', url: 'https://www.facebook.com/jfinexbulsu' },
  { name: 'Kape Marie’s', description: 'Coffee', category: 'Food & Drinks', url: 'https://www.facebook.com/profile.php?id=61556239716041' },
] as const;

const valenciaBooths = [
  { name: 'Mango Ong', description: 'Mango and bagoong', category: 'Food & Drinks', url: '' },
  { name: 'Everyday Pastil', description: 'Pastil', category: 'Food & Drinks', url: 'https://www.facebook.com/profile.php?id=61562496985612' },
  { name: 'BK Café', description: '', category: 'Food & Drinks', url: '' },
] as const;

const federizoBooths = [
  { name: 'Sweeties by Sweets & Treats', description: 'Sweets & Treats', category: 'Food & Drinks', url: 'https://www.facebook.com/profile.php?id=100057208099588' },
] as const;

const citBooths = [
  { name: 'CIT CREATIV', description: 'Photobooth, bouquets, and assorted goods', category: 'Mixed', url: 'https://www.facebook.com/CITCreativ' },
  { name: 'CIT Band', description: 'Busking', category: 'Mixed', url: 'https://www.facebook.com/band.cit' },
] as const;

export const boothAreas = ['Lover’s Lane', 'CHTM Grounds', 'CIT Grounds', 'CSSP Grounds', 'Federizo Grounds', 'Heroes Park & CBEA Grounds', 'In front of the CCJE LSC Office - CSSP Grounds', 'Natividad Hall Grounds', 'Pimentel Grounds', 'Valencia Hall'] as const;

const discoveryCategories: Record<string, readonly string[]> = {
  'Kreation': ['Art & Crafts', 'Fashion & Accessories'],
  'Hale’s Shop': ['Food & Drinks', 'Flowers', 'Fashion & Accessories'],
  'CIT CREATIV': ['Services', 'Flowers'],
};

export const booths = [
  ...loversLaneBooths.map((booth) => ({ ...booth, area: 'Lover’s Lane' })),
  ...pimentelBooths.map((booth) => ({ ...booth, area: 'Pimentel Grounds' })),
  ...cbeaBooths.map((booth) => ({ ...booth, area: 'Heroes Park & CBEA Grounds' })),
  ...federizoBooths.map((booth) => ({ ...booth, area: 'Federizo Grounds' })),
  ...citBooths.map((booth) => ({ ...booth, area: 'CIT Grounds' })),
  ...valenciaBooths.map((booth) => ({ ...booth, area: 'Valencia Hall' })),
].map((booth) => ({
  ...booth,
  discoveryCategories: discoveryCategories[booth.name] ?? [],
}));
