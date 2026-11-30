export const boothCategories = ['Food & Drinks', 'Art & Crafts', 'Fashion & Accessories', 'Books', 'Toys & Collectibles', 'Flowers', 'Mixed'] as const;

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
] as const;

export const boothAreas = ['Lover’s Lane', 'CAL Grounds', 'Pimentel Grounds', 'Heroes Park & CBEA Grounds', 'CHTM Grounds', 'CS Grounds', 'CIT Grounds', 'CSSP Grounds', 'Natividad Hall Grounds', 'In front of the CCJE LSC Office - CSSP Grounds'] as const;

const discoveryCategories: Record<string, readonly string[]> = {
  'Kreation': ['Art & Crafts', 'Fashion & Accessories'],
  'Hale’s Shop': ['Food & Drinks', 'Flowers', 'Fashion & Accessories'],
};

export const booths = loversLaneBooths.map((booth) => ({
  ...booth,
  area: 'Lover’s Lane' as string,
  discoveryCategories: discoveryCategories[booth.name] ?? [],
}));
