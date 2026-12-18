/**
 * SEO Category Landing Pages Data & Editorial Content
 * Defines metadata, H1, comprehensive local guides, FAQs, and category mappings
 * for the high-intent Vidisha search queries.
 */

export interface SEOCategoryConfig {
  key: string;
  path: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  /** Additional category IDs that belong on this landing page (e.g. repair services = home + bike repair). */
  matchCategoryIds?: string[];
  /** Optional keywords matched against category, subcategory, services, name, or description. */
  matchKeywords?: string[];
  /** When true, includes all published businesses across categories (e.g. /shops-in-vidisha). */
  matchAllPublished?: boolean;
  iconName: string;
  title: string;
  metaDescription: string;
  h1: string;
  subtitle: string;
  breadcrumbs: Array<{ name: string; url: string }>;
  localities: string[];
  editorialGuide: {
    overview: string;
    highlights: Array<{ title: string; description: string }>;
    localitiesAdvice: string;
    bookingAdvice: string;
  };
  faqs: Array<{ question: string; answer: string }>;
  relatedSearches: Array<{ label: string; url: string }>;
}

export const SEO_CATEGORY_PAGES: Record<string, SEOCategoryConfig> = {
  shops: {
    key: 'shops',
    path: '/shops-in-vidisha',
    categoryId: 'all-shops',
    categorySlug: 'categories',
    categoryName: 'Shops & Businesses',
    matchAllPublished: true,
    iconName: 'Store',
    title: 'All Shops & Businesses in Vidisha – Verified Local Directory | Vidisha City',
    metaDescription:
      'Browse all verified shops, showrooms, service providers, clinics, and local businesses in Vidisha, Madhya Pradesh with addresses, hours, and phone numbers.',
    h1: 'All Verified Shops & Businesses in Vidisha, Madhya Pradesh',
    subtitle:
      'Discover trusted retail shops, markets, healthcare providers, eateries, and essential services across Vidisha (464001).',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'All Shops in Vidisha', url: '/shops-in-vidisha' },
    ],
    localities: ['Station Road', 'Bada Bazar', 'Madhavganj', 'Tilak Chowk', 'Civil Lines', 'Durga Nagar', 'Khariphatak'],
    editorialGuide: {
      overview:
        'Vidisha City connects residents and visitors directly with genuine shops and businesses operating across Vidisha, Madhya Pradesh. From traditional market lanes in Bada Bazar, Madhavganj, and Tilak Chowk to modern showrooms and clinics on Station Road and Civil Lines, every published listing includes verified contact details, physical address, and business hours.',
      highlights: [
        {
          title: 'Direct Contact Without Middlemen',
          description:
            'Call or message local Vidisha shop owners directly via phone or WhatsApp to confirm product availability, pricing, and timings.',
        },
        {
          title: 'Organized by Category & Locality',
          description:
            'Filter shops by neighborhood such as Station Road, Bada Bazar, Durga Nagar, Khariphatak, Madhavganj, Tilak Chowk, and Civil Lines.',
        },
        {
          title: 'Verified Business Details',
          description:
            'Published profiles feature accurate addresses, Google Maps directions, opening hours, and listed products or services.',
        },
      ],
      localitiesAdvice:
        'For wedding shopping, apparel, and sweets, explore Bada Bazar and Tilak Chowk. For electronics, hotels, and dining, visit Station Road and Civil Lines.',
      bookingAdvice:
        'Most retail shops in Vidisha operate from 10:00 AM to 8:30 PM, with some markets observing a weekly off on specific days—check individual shop hours before visiting.',
    },
    faqs: [
      {
        question: 'How can I find shops near my area in Vidisha?',
        answer:
          'Use the locality filter above or visit our dedicated locality pages for Station Road, Durga Nagar, Khariphatak, Madhavganj, Tilak Chowk, Bada Bazar, and Civil Lines.',
      },
      {
        question: 'How do I add my shop to Vidisha City?',
        answer:
          'Business owners in Vidisha can submit their establishment details through the List Your Business page for administrative verification.',
      },
    ],
    relatedSearches: [
      { label: 'Mobile Shops in Vidisha', url: '/mobile-shops-in-vidisha' },
      { label: 'Grocery Shops in Vidisha', url: '/grocery-shops-in-vidisha' },
      { label: 'Clothing Shops in Vidisha', url: '/clothing-shops-in-vidisha' },
      { label: 'Browse by Locality', url: '/localities' },
    ],
  },

  mobiles: {
    key: 'mobiles',
    path: '/mobile-shops-in-vidisha',
    categoryId: 'cat-electronics',
    categorySlug: 'electronics-and-mobiles',
    categoryName: 'Mobile Shops',
    matchCategoryIds: ['cat-electronics', 'cat-mobiles'],
    matchKeywords: ['mobile', 'smartphone', 'iphone', 'telecom', 'mobile accessories', 'mobile repair', 'phone repair'],
    iconName: 'Smartphone',
    title: 'Mobile Shops in Vidisha – Smartphones, Accessories & Repair | Vidisha City',
    metaDescription:
      'Find verified mobile shops in Vidisha, MP. Compare smartphone dealers, genuine mobile accessories, screen replacement, and repair shops with addresses and contact numbers.',
    h1: 'Mobile Shops & Smartphone Stores in Vidisha, Madhya Pradesh',
    subtitle:
      'Authorized smartphone retailers, mobile accessories stores, and phone repair centres across Station Road, Tilak Chowk, and Bada Bazar.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Mobile Shops in Vidisha', url: '/mobile-shops-in-vidisha' },
    ],
    localities: ['Station Road', 'Tilak Chowk', 'Madhavganj', 'Bada Bazar', 'Civil Lines', 'Khariphatak', 'Durga Nagar'],
    editorialGuide: {
      overview:
        'Whether you are buying a new Android or iOS smartphone, looking for genuine chargers and tempered glass, or needing quick mobile screen and battery repair, Vidisha’s mobile dealers offer multi-brand options with local warranty support.',
      highlights: [
        {
          title: 'Multi-Brand Smartphone Showrooms',
          description:
            'Compare latest 5G smartphones, EMI finance options, and exchange offers directly with authorized mobile retailers in Vidisha.',
        },
        {
          title: 'Accessories & Protection',
          description:
            'Find original data cables, power banks, Bluetooth audio gear, back covers, and screen protectors across central Vidisha markets.',
        },
        {
          title: 'Mobile Repair & Servicing',
          description:
            'Connect with local technicians for display replacement, charging port repair, battery replacement, and software troubleshooting.',
        },
      ],
      localitiesAdvice:
        'Station Road, Tilak Chowk, and Madhavganj host a dense concentration of mobile showrooms and repair counters.',
      bookingAdvice:
        'Call ahead to confirm stock of specific smartphone models or spare parts before visiting the store.',
    },
    faqs: [
      {
        question: 'Where are the main mobile markets in Vidisha?',
        answer:
          'Station Road, Tilak Chowk, and Madhavganj are the primary hubs for smartphone stores, accessories, and mobile servicing in Vidisha.',
      },
      {
        question: 'Do mobile shops in Vidisha offer EMI and exchange?',
        answer:
          'Many authorized smartphone dealers in Vidisha support zero-down-payment EMI schemes and old-phone exchange; contact the store directly for current eligibility.',
      },
    ],
    relatedSearches: [
      { label: 'Electronics Shops in Vidisha', url: '/electronics-shops-in-vidisha' },
      { label: 'Repair Services in Vidisha', url: '/repair-services-in-vidisha' },
      { label: 'Station Road Businesses', url: '/locality/station-road' },
      { label: 'All Shops in Vidisha', url: '/shops-in-vidisha' },
    ],
  },

  grocery: {
    key: 'grocery',
    path: '/grocery-shops-in-vidisha',
    categoryId: 'cat-grocery',
    categorySlug: 'grocery-and-supermarkets',
    categoryName: 'Grocery and Supermarkets',
    matchCategoryIds: ['cat-grocery'],
    matchKeywords: ['grocery', 'kirana', 'supermarket', 'mart', 'grains', 'provisions', 'ration', 'dairy'],
    iconName: 'ShoppingBag',
    title: 'Grocery Shops in Vidisha – Kirana Stores & Supermarkets | Vidisha City',
    metaDescription:
      'Discover verified grocery shops, kirana stores, and supermarkets in Vidisha, MP. Find daily essentials, grains, pulses, spices, and home delivery contacts.',
    h1: 'Grocery Shops, Kirana Stores & Supermarkets in Vidisha',
    subtitle:
      'Trusted neighborhood kirana stores, wholesale grain merchants, and modern supermarkets serving Vidisha families.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Grocery Shops in Vidisha', url: '/grocery-shops-in-vidisha' },
    ],
    localities: ['Bada Bazar', 'Durga Nagar', 'Station Road', 'Madhavganj', 'Tilak Chowk', 'Civil Lines', 'Khariphatak'],
    editorialGuide: {
      overview:
        'Vidisha’s grocery ecosystem blends traditional wholesale grain and kirana stores with self-service supermarkets. Shoppers can source Sharbati wheat, pulses, spices, edible oils, packaged foods, and household cleaning supplies across every major locality.',
      highlights: [
        {
          title: 'Grains, Pulses & Spices',
          description:
            'Vidisha is known across Madhya Pradesh for quality wheat and pulses, with established wholesale and retail kirana stores offering bulk and monthly ration packs.',
        },
        {
          title: 'Neighborhood Supermarkets',
          description:
            'Modern mini-marts in residential neighborhoods provide packaged groceries, dairy products, snacks, and personal care under one roof.',
        },
        {
          title: 'Local Home Delivery',
          description:
            'Many kirana shops and supermarkets accept monthly grocery lists over WhatsApp for convenient neighborhood delivery.',
        },
      ],
      localitiesAdvice:
        'Bada Bazar and Madhavganj are popular for wholesale and bulk ration shopping, while Durga Nagar, Civil Lines, and Khariphatak offer convenient neighborhood marts.',
      bookingAdvice:
        'Share your monthly list on WhatsApp or call the store directly to check same-day home delivery availability in your colony.',
    },
    faqs: [
      {
        question: 'Do grocery stores in Vidisha take orders on WhatsApp?',
        answer:
          'Yes, many local kirana stores and supermarkets in Vidisha accept grocery lists via phone call or WhatsApp.',
      },
      {
        question: 'Where can I buy wholesale groceries and grains in Vidisha?',
        answer:
          'Bada Bazar and Madhavganj feature established wholesale and semi-wholesale kirana merchants.',
      },
    ],
    relatedSearches: [
      { label: 'Bada Bazar Shops', url: '/locality/bada-bazar' },
      { label: 'Durga Nagar Shops', url: '/locality/durga-nagar' },
      { label: 'Bakeries & Sweets', url: '/category/bakeries-and-sweets' },
      { label: 'All Shops in Vidisha', url: '/shops-in-vidisha' },
    ],
  },

  medicalStores: {
    key: 'medicalStores',
    path: '/medical-stores-in-vidisha',
    categoryId: 'cat-medical-stores',
    categorySlug: 'medical-stores',
    categoryName: 'Medical Stores & Pharmacies',
    matchCategoryIds: ['cat-medical-stores', 'cat-medical', 'cat-pharmacy', 'cat-hospitals', 'cat-doctors'],
    matchKeywords: ['medical store', 'pharmacy', 'chemist', 'medicine', 'pharma', 'drug', 'surgical', 'apollo', 'medplus'],
    iconName: 'Pill',
    title: 'Medical Stores in Vidisha – Pharmacies & Chemists | Vidisha City',
    metaDescription:
      'Find verified medical stores, chemist shops, and 24-hour pharmacies in Vidisha, MP with addresses, phone numbers, and nearby clinic locations.',
    h1: 'Medical Stores, Chemists & Pharmacies in Vidisha, Madhya Pradesh',
    subtitle:
      'Verified pharmacy outlets, prescription chemists, and surgical supply stores across Vidisha.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Medical Stores in Vidisha', url: '/medical-stores-in-vidisha' },
    ],
    localities: ['Station Road', 'Civil Lines', 'Durga Nagar', 'Khariphatak', 'Madhavganj', 'Tilak Chowk', 'Bada Bazar'],
    editorialGuide: {
      overview:
        'Access to genuine medicines and healthcare essentials is critical for families in Vidisha. Local medical stores supply prescription medicines, generic alternatives, baby care, orthopedic supports, and home health monitoring devices.',
      highlights: [
        {
          title: 'Prescription & Generic Medicines',
          description:
            'Licensed chemists stocking everyday prescriptions, chronic care medications, and surgical consumables.',
        },
        {
          title: 'Hospital-Adjacent Pharmacies',
          description:
            'Pharmacies near clinics and nursing homes often maintain extended evening and night hours for urgent needs.',
        },
        {
          title: 'Direct Availability Check',
          description:
            'Call or message pharmacies directly to verify medicine availability before traveling across town.',
        },
      ],
      localitiesAdvice:
        'Medical stores cluster around Station Road, Civil Lines, Shastri Nagar, and major hospital corridors, with neighborhood chemists in Durga Nagar and Khariphatak.',
      bookingAdvice:
        'Always carry a valid doctor’s prescription for scheduled medications and verify expiry dates at pickup.',
    },
    faqs: [
      {
        question: 'How can I check if a medicine is in stock at a Vidisha medical store?',
        answer:
          'You can call or send a WhatsApp inquiry directly to the verified pharmacy numbers listed on Vidisha City.',
      },
      {
        question: 'Where are medical stores located in Vidisha?',
        answer:
          'Chemists operate across Station Road, Civil Lines, Madhavganj, Durga Nagar, Khariphatak, and near hospitals.',
      },
    ],
    relatedSearches: [
      { label: 'Doctors in Vidisha', url: '/doctors-in-vidisha' },
      { label: 'Hospitals in Vidisha', url: '/hospitals-in-vidisha' },
      { label: 'Civil Lines Businesses', url: '/locality/civil-lines' },
      { label: 'All Shops in Vidisha', url: '/shops-in-vidisha' },
    ],
  },

  clothing: {
    key: 'clothing',
    path: '/clothing-shops-in-vidisha',
    categoryId: 'cat-clothing',
    categorySlug: 'clothing-and-fashion',
    categoryName: 'Clothing and Fashion',
    matchCategoryIds: ['cat-clothing'],
    matchKeywords: ['clothing', 'saree', 'garment', 'fashion', 'bridal', 'kurta', 'menswear', 'kids wear', 'boutique', 'textile'],
    iconName: 'Shirt',
    title: 'Clothing Shops in Vidisha – Sarees, Menswear & Bridal Showrooms | Vidisha City',
    metaDescription:
      'Explore clothing shops in Vidisha, MP. Discover saree emporiums, bridal lehengas, menswear showrooms, kids wear, and tailoring boutiques in Bada Bazar & Tilak Chowk.',
    h1: 'Clothing Shops, Saree Showrooms & Fashion Stores in Vidisha',
    subtitle:
      'Traditional Chanderi sarees, wedding trousseaus, menswear, kids garments, and everyday fashion across Vidisha.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Clothing Shops in Vidisha', url: '/clothing-shops-in-vidisha' },
    ],
    localities: ['Bada Bazar', 'Tilak Chowk', 'Madhavganj', 'Station Road', 'Civil Lines', 'Durga Nagar'],
    editorialGuide: {
      overview:
        'Vidisha is a regional destination for textile and wedding apparel shopping, especially renowned for Chanderi and Maheshwari sarees, bridal lehengas, suiting-shirting, and readymade family fashion.',
      highlights: [
        {
          title: 'Bridal & Festive Saree Emporiums',
          description:
            'Explore handloom Chanderi, silk, and designer sarees curated for weddings and festive occasions.',
        },
        {
          title: 'Menswear & Ethnic Tailoring',
          description:
            'Multi-brand shirts, denim, formal suiting fabrics, sherwanis, and custom ethnic wear showrooms.',
        },
        {
          title: 'Kids & Everyday Readymades',
          description:
            'Family apparel stores offering seasonal collections for infants, school-age children, and casual daily wear.',
        },
      ],
      localitiesAdvice:
        'Bada Bazar and Tilak Chowk are Vidisha’s traditional heartland for sarees, wedding shopping, and cloth merchants, while Station Road and Madhavganj offer readymade brand showrooms.',
      bookingAdvice:
        'During wedding seasons and festivals, visit earlier in the afternoon to avoid peak evening market crowds.',
    },
    faqs: [
      {
        question: 'Which market in Vidisha is best for sarees and wedding clothes?',
        answer:
          'Bada Bazar and Tilak Chowk are the primary markets in Vidisha for sarees, bridal wear, and wedding textiles.',
      },
      {
        question: 'Can I find branded readymade garments in Vidisha?',
        answer:
          'Yes, multi-brand family garment showrooms on Station Road, Madhavganj, and Bada Bazar stock branded menswear, womenswear, and kids clothing.',
      },
    ],
    relatedSearches: [
      { label: 'Bada Bazar Shops', url: '/locality/bada-bazar' },
      { label: 'Tilak Chowk Shops', url: '/locality/tilak-chowk' },
      { label: 'Gift Shops in Vidisha', url: '/category/gift-shops' },
      { label: 'All Shops in Vidisha', url: '/shops-in-vidisha' },
    ],
  },

  electronics: {
    key: 'electronics',
    path: '/electronics-shops-in-vidisha',
    categoryId: 'cat-electronics',
    categorySlug: 'electronics-and-mobiles',
    categoryName: 'Electronics and Mobiles',
    matchCategoryIds: ['cat-electronics'],
    matchKeywords: ['electronics', 'led tv', 'refrigerator', 'washing machine', 'air conditioner', 'laptop', 'inverter'],
    iconName: 'Tv',
    title: 'Electronics Shops in Vidisha – Appliances, TVs, Laptops & Inverters | Vidisha City',
    metaDescription:
      'Find verified electronics shops in Vidisha, MP. Compare LED TVs, refrigerators, air conditioners, laptops, inverters, and home appliances with contact numbers.',
    h1: 'Electronics Shops & Home Appliance Showrooms in Vidisha',
    subtitle:
      'Trusted dealers for LED TVs, refrigerators, ACs, washing machines, laptops, inverters, and electrical appliances in Vidisha.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Electronics Shops in Vidisha', url: '/electronics-shops-in-vidisha' },
    ],
    localities: ['Station Road', 'Tilak Chowk', 'Madhavganj', 'Civil Lines', 'Bada Bazar', 'Khariphatak'],
    editorialGuide: {
      overview:
        'Electronics showrooms in Vidisha supply home appliances, personal computing, power backup solutions, and kitchen electronics with manufacturer warranty and local installation support.',
      highlights: [
        {
          title: 'Major Home Appliances',
          description:
            'Air conditioners, desert coolers, frost-free refrigerators, washing machines, and smart LED TVs from leading brands.',
        },
        {
          title: 'Inverters, Batteries & Solar',
          description:
            'Reliable sine-wave inverters, tubular batteries, and voltage stabilizers essential for home and shop backup.',
        },
        {
          title: 'Laptops, Printers & Accessories',
          description:
            'Desktop setups, student laptops, CCTV cameras, Wi-Fi routers, and computer peripherals.',
        },
      ],
      localitiesAdvice:
        'Station Road, Madhavganj, and Tilak Chowk feature established multi-brand electronics showrooms with delivery and installation across Vidisha.',
      bookingAdvice:
        'Ask about brand installation timelines, zero-cost EMI schemes, and old-appliance exchange before finalizing your purchase.',
    },
    faqs: [
      {
        question: 'Do electronics stores in Vidisha provide home delivery and installation?',
        answer:
          'Yes, most appliance showrooms in Vidisha arrange local delivery and coordinate brand technician installation for ACs, TVs, and washing machines.',
      },
      {
        question: 'Where can I buy inverters and batteries in Vidisha?',
        answer:
          'Station Road and Madhavganj have dedicated power-backup and electronics dealers stocking inverters and batteries.',
      },
    ],
    relatedSearches: [
      { label: 'Mobile Shops in Vidisha', url: '/mobile-shops-in-vidisha' },
      { label: 'Repair Services in Vidisha', url: '/repair-services-in-vidisha' },
      { label: 'Furniture Shops in Vidisha', url: '/furniture-shops-in-vidisha' },
      { label: 'Madhavganj Shops', url: '/locality/madhavganj' },
    ],
  },

  furniture: {
    key: 'furniture',
    path: '/furniture-shops-in-vidisha',
    categoryId: 'cat-furniture',
    categorySlug: 'furniture-and-home-decor',
    categoryName: 'Furniture and Home Decor',
    matchCategoryIds: ['cat-furniture'],
    matchKeywords: ['furniture', 'sofa', 'bed', 'almirah', 'wardrobe', 'mattress', 'dining table', 'office chair', 'wood', 'decor'],
    iconName: 'Armchair',
    title: 'Furniture Shops in Vidisha – Sofas, Beds, Almirahs & Decor | Vidisha City',
    metaDescription:
      'Discover verified furniture shops in Vidisha, MP. Explore wooden beds, sofa sets, steel almirahs, office furniture, mattresses, and home decor showrooms.',
    h1: 'Furniture Shops & Home Decor Showrooms in Vidisha',
    subtitle:
      'Teak and sheesham wood furniture, modular wardrobes, sofa sets, mattresses, and office seating in Vidisha.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Furniture Shops in Vidisha', url: '/furniture-shops-in-vidisha' },
    ],
    localities: ['Station Road', 'Sanchi Road', 'Madhavganj', 'Bada Bazar', 'Tilak Chowk', 'Civil Lines'],
    editorialGuide: {
      overview:
        'Whether furnishing a new home, upgrading a bedroom, or setting up an office in Vidisha, local furniture showrooms and workshops offer both ready-made and custom-crafted wooden and steel furniture.',
      highlights: [
        {
          title: 'Solid Wood & Wedding Furniture',
          description:
            'Crafted double beds, dining tables, dressing tables, and teakwood sofa sets built for long-term durability.',
        },
        {
          title: 'Steel Almirahs & Storage',
          description:
            'Powder-coated steel wardrobes, office filing cabinets, and modular storage units.',
        },
        {
          title: 'Mattresses & Soft Furnishings',
          description:
            'Orthopedic and memory-foam mattresses, curtains, cushions, and interior decor accents.',
        },
      ],
      localitiesAdvice:
        'Large furniture showrooms are located along Station Road, Sanchi Road, and Madhavganj, with easy transport access for home delivery.',
      bookingAdvice:
        'Confirm wood type, warranty terms, and local delivery charges before placing custom furniture orders.',
    },
    faqs: [
      {
        question: 'Can I order custom-sized beds or sofas in Vidisha?',
        answer:
          'Yes, many furniture showrooms and timber workshops in Vidisha accept custom dimensions and fabric/finish selections.',
      },
      {
        question: 'Do furniture shops in Vidisha deliver locally?',
        answer:
          'Most showrooms arrange tempo or loader delivery across Vidisha city and nearby tehsils.',
      },
    ],
    relatedSearches: [
      { label: 'Electronics Shops in Vidisha', url: '/electronics-shops-in-vidisha' },
      { label: 'Home Repair Services', url: '/repair-services-in-vidisha' },
      { label: 'Station Road Businesses', url: '/locality/station-road' },
      { label: 'All Shops in Vidisha', url: '/shops-in-vidisha' },
    ],
  },

  restaurants: {
    key: 'restaurants',
    path: '/restaurants-in-vidisha',
    categoryId: 'cat-restaurants',
    categorySlug: 'restaurants-and-cafes',
    categoryName: 'Restaurants and Cafes',
    iconName: 'UtensilsCrossed',
    title: 'Restaurants in Vidisha – Best Places to Eat, Pure Veg & Cafes | Vidisha City',
    metaDescription: 'Discover verified restaurants and cafes in Vidisha. Explore pure vegetarian thalis, multi-cuisine family dining, cafes, and sweet shops with addresses and contacts.',
    h1: 'Restaurants and Cafes in Vidisha, Madhya Pradesh',
    subtitle: 'From authentic pure-veg family thalis and hot jalebis to cozy cafes and dining destinations in Vidisha.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Restaurants in Vidisha', url: '/restaurants-in-vidisha' },
    ],
    localities: ['Station Road', 'Bada Bazar', 'Civil Lines', 'Madhavganj', 'Durga Nagar', 'Khariphatak'],
    editorialGuide: {
      overview:
        'Vidisha has a rich culinary tradition influenced by Malwa and Bundelkhand flavors. The city is well known for pure vegetarian family dining, morning poha-jalebi and kachoris, executive lunch thalis, and festive sweet marts.',
      highlights: [
        {
          title: 'Pure Vegetarian Family Dining',
          description:
            'Established dining destinations in Vidisha serve North Indian curries, paneer dishes, South Indian snacks, and traditional thalis.',
        },
        {
          title: 'Morning Breakfast & Sweets',
          description:
            'Station Road and Bada Bazar are popular morning stops for freshly prepared kachoris, samosas, poha, and warm jalebis.',
        },
        {
          title: 'Modern Cafes & Fast Food',
          description:
            'Cafes, pizza outlets, and dessert parlours across Civil Lines and Station Road offer comfortable seating and quick bites.',
        },
      ],
      localitiesAdvice:
        'Station Road hosts family restaurants ideal for travelers, Bada Bazar is famous for street snacks and sweets, and Civil Lines offers quiet cafe seating.',
      bookingAdvice:
        'During festivals and weekends, call ahead for family table reservations or bulk sweet orders.',
    },
    faqs: [
      {
        question: 'Are pure vegetarian restaurants available in Vidisha?',
        answer:
          'Yes, most family restaurants and dining halls in Vidisha serve 100% pure vegetarian menus with North Indian, South Indian, and thali options.',
      },
      {
        question: 'Where can I find breakfast and sweets in Vidisha?',
        answer:
          'Station Road and Bada Bazar are well-known areas for morning poha-jalebi, samosa-kachori, and traditional sweet shops.',
      },
    ],
    relatedSearches: [
      { label: 'Hotels in Vidisha', url: '/hotels-in-vidisha' },
      { label: 'Bakeries & Sweets in Vidisha', url: '/category/bakeries-and-sweets' },
      { label: 'Station Road Businesses', url: '/locality/station-road' },
      { label: 'Bada Bazar Businesses', url: '/locality/bada-bazar' },
    ],
  },

  hotels: {
    key: 'hotels',
    path: '/hotels-in-vidisha',
    categoryId: 'cat-hotels',
    categorySlug: 'hotels-and-resorts',
    categoryName: 'Hotels and Resorts',
    iconName: 'Hotel',
    title: 'Hotels in Vidisha – Lodges, AC Rooms & Resorts | Vidisha City',
    metaDescription: 'Find verified hotels and lodges in Vidisha, MP. Compare AC rooms, family stays, and banquet lodges near Vidisha Railway Station & Sanchi Road with contact details.',
    h1: 'Hotels, Lodges and Resorts in Vidisha, Madhya Pradesh',
    subtitle: 'Verified accommodations for families, pilgrims visiting Sanchi Stupa, and business travelers in Vidisha.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Hotels in Vidisha', url: '/hotels-in-vidisha' },
    ],
    localities: ['Station Road', 'Civil Lines', 'Sanchi Road', 'Khariphatak', 'Madhavganj'],
    editorialGuide: {
      overview:
        'Vidisha serves as a convenient gateway for visitors exploring UNESCO World Heritage Sanchi Stupa (9 km away), Udayagiri Caves (5 km away), and the Heliodorus Pillar. Accommodations range from railway station lodges to AC hotels and banquet lawns.',
      highlights: [
        {
          title: 'Railway Station Proximity',
          description:
            'Hotels along Station Road and Civil Lines provide convenient access for guests arriving by train.',
        },
        {
          title: 'Sanchi & Heritage Access',
          description:
            'Properties along Sanchi Road and central Vidisha make day trips to Sanchi Stupa and Udayagiri Caves straightforward.',
        },
        {
          title: 'Banquets & Family Functions',
          description:
            'Spacious AC marriage halls and hotel banquet spaces host social gatherings and visiting wedding guests.',
        },
      ],
      localitiesAdvice:
        'Choose Station Road for early train departures, Civil Lines for quiet stays near government offices, and Sanchi Road for highway access.',
      bookingAdvice:
        'Advance booking is advisable during winter tourist months (October–March) and wedding seasons.',
    },
    faqs: [
      {
        question: 'Which hotels in Vidisha are near the Railway Station?',
        answer:
          'Several hotels and lodges are located along Station Road within walking or short auto distance of Vidisha Railway Station.',
      },
      {
        question: 'Is Vidisha convenient for visiting Sanchi Stupa?',
        answer:
          'Yes, Vidisha is approximately 9 km from Sanchi Stupa and 5 km from Udayagiri Caves with regular transport options.',
      },
    ],
    relatedSearches: [
      { label: 'Restaurants in Vidisha', url: '/restaurants-in-vidisha' },
      { label: 'Station Road Businesses', url: '/locality/station-road' },
      { label: 'Civil Lines Businesses', url: '/locality/civil-lines' },
      { label: 'All Categories', url: '/categories' },
    ],
  },

  doctors: {
    key: 'doctors',
    path: '/doctors-in-vidisha',
    categoryId: 'cat-doctors',
    categorySlug: 'doctors-and-dentists',
    categoryName: 'Doctors and Dentists',
    iconName: 'Stethoscope',
    title: 'Doctors in Vidisha – Physicians, Dentists & Clinics | Vidisha City',
    metaDescription: 'Find verified doctors in Vidisha, MP. Search general physicians, dental clinics, pediatricians, gynecologists, and specialists with OPD hours and phone numbers.',
    h1: 'Doctors, Dentists and Specialist Clinics in Vidisha',
    subtitle: 'Verified medical practitioners, dental clinics, and specialist OPD consultations across Vidisha.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Doctors in Vidisha', url: '/doctors-in-vidisha' },
    ],
    localities: ['Civil Lines', 'Station Road', 'Durga Nagar', 'Madhavganj', 'Khariphatak', 'Tilak Chowk'],
    editorialGuide: {
      overview:
        'Vidisha is home to experienced medical practitioners serving residents across the city and district. Residents can locate general physicians, dental clinics, pediatricians, gynecologists, and orthopedic specialists with clear clinic addresses and OPD hours.',
      highlights: [
        {
          title: 'Specialist Consultations',
          description:
            'Connect with general physicians, pediatricians, gynecologists, skin specialists, and orthopedic doctors.',
        },
        {
          title: 'Dental Care Clinics',
          description:
            'Dental clinics offering checkups, root canal treatment, scaling, fillings, and orthodontic care.',
        },
        {
          title: 'Direct OPD Inquiry',
          description:
            'Verify morning and evening OPD consultation timings by calling the clinic directly before visiting.',
        },
      ],
      localitiesAdvice:
        'Clinics are concentrated across Civil Lines, Station Road, Shastri Nagar, and residential hubs like Durga Nagar.',
      bookingAdvice:
        'Most private clinics hold morning and evening OPD sessions; call ahead to confirm doctor availability.',
    },
    faqs: [
      {
        question: 'How do I book an appointment with a doctor in Vidisha?',
        answer:
          'Contact the clinic directly using the phone or WhatsApp number on their Vidisha City business profile.',
      },
      {
        question: 'Where can I find dental clinics in Vidisha?',
        answer:
          'Dental clinics operate across Station Road, Civil Lines, Durga Nagar, and Madhavganj.',
      },
    ],
    relatedSearches: [
      { label: 'Hospitals in Vidisha', url: '/hospitals-in-vidisha' },
      { label: 'Medical Stores in Vidisha', url: '/medical-stores-in-vidisha' },
      { label: 'Civil Lines Clinics', url: '/locality/civil-lines' },
      { label: 'All Categories', url: '/categories' },
    ],
  },

  hospitals: {
    key: 'hospitals',
    path: '/hospitals-in-vidisha',
    categoryId: 'cat-hospitals',
    categorySlug: 'hospitals-and-clinics',
    categoryName: 'Hospitals and Clinics',
    matchCategoryIds: ['cat-hospitals'],
    matchKeywords: ['hospital', 'nursing home', 'clinic', 'pathology', 'diagnostic', 'maternity', 'emergency', 'lab'],
    iconName: 'Building2',
    title: 'Hospitals in Vidisha – Clinics, Nursing Homes & Diagnostics | Vidisha City',
    metaDescription:
      'Find verified hospitals, nursing homes, maternity centres, and diagnostic pathology labs in Vidisha, MP with addresses, hours, and emergency contact numbers.',
    h1: 'Hospitals, Nursing Homes & Diagnostic Clinics in Vidisha',
    subtitle:
      'Multi-specialty healthcare centres, maternity hospitals, and pathology labs serving Vidisha district.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Hospitals in Vidisha', url: '/hospitals-in-vidisha' },
    ],
    localities: ['Civil Lines', 'Station Road', 'Durga Nagar', 'Khariphatak', 'Madhavganj'],
    editorialGuide: {
      overview:
        'Hospitals and nursing homes in Vidisha provide inpatient care, emergency assistance, maternity facilities, surgical departments, and diagnostic pathology services for patients across Vidisha district.',
      highlights: [
        {
          title: 'Multi-Specialty & Maternity Care',
          description:
            'Private nursing homes and hospitals offering general surgery, gynecology, pediatrics, and inpatient rooms.',
        },
        {
          title: 'Diagnostic & Pathology Labs',
          description:
            'Blood testing, ultrasound, X-ray, and preventive health checkup facilities.',
        },
        {
          title: '24/7 Emergency Contacts',
          description:
            'Direct hospital reception phone numbers and Google Maps navigation links for quick access.',
        },
      ],
      localitiesAdvice:
        'Major private clinics and diagnostic facilities are located around Civil Lines, Station Road, and Shastri Nagar.',
      bookingAdvice:
        'Keep hospital reception phone numbers saved for urgent inquiries and verify visiting hours beforehand.',
    },
    faqs: [
      {
        question: 'Where are major private hospitals and clinics located in Vidisha?',
        answer:
          'Private hospitals, nursing homes, and diagnostic centres are situated across Civil Lines, Station Road, and Shastri Nagar.',
      },
      {
        question: 'Can I find pathology labs on Vidisha City?',
        answer:
          'Yes, diagnostic centres and clinics listed under Hospitals and Clinics include contact details and timings.',
      },
    ],
    relatedSearches: [
      { label: 'Doctors in Vidisha', url: '/doctors-in-vidisha' },
      { label: 'Medical Stores in Vidisha', url: '/medical-stores-in-vidisha' },
      { label: 'Civil Lines Businesses', url: '/locality/civil-lines' },
      { label: 'All Categories', url: '/categories' },
    ],
  },

  coaching: {
    key: 'coaching',
    path: '/coaching-in-vidisha',
    categoryId: 'cat-coaching',
    categorySlug: 'coaching-centres',
    categoryName: 'Coaching Centres',
    iconName: 'GraduationCap',
    title: 'Coaching in Vidisha – MPPSC, UPSC, SSC, JEE & NEET Prep | Vidisha City',
    metaDescription: 'Find verified coaching institutes in Vidisha, MP for MPPSC, SSC, Banking, IIT-JEE, NEET, and school board exam preparation with addresses and batch inquiry numbers.',
    h1: 'Coaching Institutes & Academic Centres in Vidisha',
    subtitle: 'Competitive exam preparation, school tuition centres, and student study libraries in Vidisha.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Coaching in Vidisha', url: '/coaching-in-vidisha' },
    ],
    localities: ['Station Road', 'Civil Lines', 'Durga Nagar', 'Madhavganj', 'Tilak Chowk'],
    editorialGuide: {
      overview:
        'Coaching centres in Vidisha support students preparing for MPPSC, SSC, Banking, Vyapam, IIT-JEE, NEET, and Class 9–12 board examinations alongside quiet self-study libraries.',
      highlights: [
        {
          title: 'Competitive Exam Preparation',
          description:
            'Batches covering Madhya Pradesh GK, Quantitative Aptitude, Reasoning, English, and General Studies.',
        },
        {
          title: 'School & Entrance Foundation',
          description:
            'Subject coaching in Mathematics, Physics, Chemistry, Biology, and Commerce for board and entrance exams.',
        },
        {
          title: 'Self-Study Libraries',
          description:
            'Quiet reading rooms with Wi-Fi and dedicated study desks for full-day exam preparation.',
        },
      ],
      localitiesAdvice:
        'Station Road, Mukharji Nagar, and Civil Lines host major coaching centres and student study halls.',
      bookingAdvice:
        'Ask institutes about upcoming batch dates, fee structures, and demo classes before enrolling.',
    },
    faqs: [
      {
        question: 'Which competitive exams do Vidisha coaching centres prepare students for?',
        answer:
          'Institutes in Vidisha offer batches for MPPSC, SSC, Banking, MP Police/Patwari, IIT-JEE, NEET, and school board exams.',
      },
      {
        question: 'Do coaching institutes in Vidisha offer demo classes?',
        answer:
          'Many institutes offer introductory or demo sessions; contact the centre directly to check their current schedule.',
      },
    ],
    relatedSearches: [
      { label: 'Schools in Vidisha', url: '/category/schools-and-education' },
      { label: 'Station Road Businesses', url: '/locality/station-road' },
      { label: 'Gyms in Vidisha', url: '/gyms-in-vidisha' },
      { label: 'All Categories', url: '/categories' },
    ],
  },

  gyms: {
    key: 'gyms',
    path: '/gyms-in-vidisha',
    categoryId: 'cat-gyms',
    categorySlug: 'gyms-and-fitness',
    categoryName: 'Gyms and Fitness',
    iconName: 'Dumbbell',
    title: 'Gyms in Vidisha – Fitness Clubs, Workout & Yoga Centres | Vidisha City',
    metaDescription: 'Discover verified gyms and fitness centres in Vidisha, MP. Find strength training, cardio equipment, personal trainers, and yoga studios with timings and contacts.',
    h1: 'Gyms, Fitness Clubs & Yoga Centres in Vidisha',
    subtitle: 'Strength training, cardio gyms, functional fitness, and yoga studios across Vidisha.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Gyms in Vidisha', url: '/gyms-in-vidisha' },
    ],
    localities: ['Station Road', 'Civil Lines', 'Durga Nagar', 'Khariphatak', 'Madhavganj'],
    editorialGuide: {
      overview:
        'Fitness centres and yoga studios in Vidisha provide structured workout floors with strength machines, free weights, treadmills, and trainer supervision for residents of all age groups.',
      highlights: [
        {
          title: 'Strength & Cardio Floors',
          description:
            'Equipped workout zones featuring cable stations, free weights, squat racks, and cardio treadmills.',
        },
        {
          title: 'Personal Training & Yoga',
          description:
            'Guided fitness programs for fat loss, strength building, flexibility, and wellness.',
        },
        {
          title: 'Flexible Batch Timings',
          description:
            'Morning and evening workout sessions designed for students, professionals, and families.',
        },
      ],
      localitiesAdvice:
        'Gyms operate conveniently across Civil Lines, Station Road, Durga Nagar, and Khariphatak.',
      bookingAdvice:
        'Inquire directly about monthly/quarterly plans, women’s batch timings, and trial sessions.',
    },
    faqs: [
      {
        question: 'Do gyms in Vidisha have morning and evening batches?',
        answer:
          'Yes, most gyms in Vidisha open early in the morning (around 5:30–6:00 AM) and operate through evening hours until 9:00–10:00 PM.',
      },
      {
        question: 'Are separate women’s timings or trainers available?',
        answer:
          'Several fitness centres offer dedicated women’s batches or guided training; check directly with the gym via phone or WhatsApp.',
      },
    ],
    relatedSearches: [
      { label: 'Doctors in Vidisha', url: '/doctors-in-vidisha' },
      { label: 'Salons & Beauty in Vidisha', url: '/category/salons-and-beauty' },
      { label: 'Durga Nagar Businesses', url: '/locality/durga-nagar' },
      { label: 'All Categories', url: '/categories' },
    ],
  },

  repairServices: {
    key: 'repairServices',
    path: '/repair-services-in-vidisha',
    categoryId: 'cat-home-repair',
    categorySlug: 'home-repair-services',
    categoryName: 'Repair Services',
    matchCategoryIds: ['cat-home-repair', 'cat-bike-repair'],
    matchKeywords: ['repair', 'electrician', 'plumber', 'ac technician', 'carpenter', 'mechanic', 'service center', 'appliance repair', 'painter'],
    iconName: 'Wrench',
    title: 'Repair Services in Vidisha – Electricians, Plumbers, AC & Bike Repair | Vidisha City',
    metaDescription:
      'Find verified repair services in Vidisha, MP. Contact electricians, plumbers, AC & fridge technicians, carpenters, appliance repair, and two-wheeler mechanics.',
    h1: 'Repair Services & Technicians in Vidisha, Madhya Pradesh',
    subtitle:
      'Trusted electricians, plumbers, AC technicians, appliance repairers, carpenters, and vehicle service centres in Vidisha.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Repair Services in Vidisha', url: '/repair-services-in-vidisha' },
    ],
    localities: ['Station Road', 'Durga Nagar', 'Khariphatak', 'Madhavganj', 'Tilak Chowk', 'Bada Bazar', 'Civil Lines'],
    editorialGuide: {
      overview:
        'Finding a reliable technician on time saves hours of hassle. Vidisha City lists verified home repair specialists, appliance technicians, electricians, plumbers, and two-wheeler mechanics so you can call or message them directly.',
      highlights: [
        {
          title: 'Home Maintenance Trades',
          description:
            'Wiring electricians, plumbing repair, carpentry, waterproofing, and house painting contractors.',
        },
        {
          title: 'AC, Fridge & Appliance Servicing',
          description:
            'Seasonal AC gas refilling and servicing, refrigerator repair, RO purifier maintenance, and washing machine technicians.',
        },
        {
          title: 'Two-Wheeler & Auto Servicing',
          description:
            'Multi-brand bike mechanics, periodic servicing, puncture repair, and genuine spare parts dealers.',
        },
      ],
      localitiesAdvice:
        'Repair service providers operate across all Vidisha wards including Station Road, Durga Nagar, Khariphatak, Madhavganj, and Civil Lines.',
      bookingAdvice:
        'Describe the fault and share your locality when calling so the technician can carry appropriate tools and spare parts.',
    },
    faqs: [
      {
        question: 'Can I book an electrician or plumber for home visits in Vidisha?',
        answer:
          'Yes, most home repair technicians listed on Vidisha City provide doorstep visits across Vidisha city localities.',
      },
      {
        question: 'Are AC and appliance repair technicians listed here?',
        answer:
          'Yes, you can contact listed AC, refrigerator, and electrical repair technicians directly by phone or WhatsApp.',
      },
    ],
    relatedSearches: [
      { label: 'Electronics Shops in Vidisha', url: '/electronics-shops-in-vidisha' },
      { label: 'Furniture Shops in Vidisha', url: '/furniture-shops-in-vidisha' },
      { label: 'Khariphatak Businesses', url: '/locality/khariphatak' },
      { label: 'All Shops in Vidisha', url: '/shops-in-vidisha' },
    ],
  },

  petShops: {
    key: 'petShops',
    path: '/pet-shops-in-vidisha',
    categoryId: 'cat-pet-shops',
    categorySlug: 'pet-shops-and-services',
    categoryName: 'Pet Shops and Services',
    matchCategoryIds: ['cat-pet-shops'],
    matchKeywords: ['pet', 'pet shop', 'dog food', 'cat food', 'aquarium', 'puppy', 'pet accessories', 'pet care'],
    iconName: 'PawPrint',
    title: 'Pet Shops in Vidisha – Pet Food, Accessories & Aquarium Supplies | Vidisha City',
    metaDescription:
      'Find verified pet shops in Vidisha, MP. Explore dog food, cat food, pet accessories, aquarium supplies, grooming essentials, and pet care stores with phone numbers.',
    h1: 'Pet Shops & Pet Care Stores in Vidisha, Madhya Pradesh',
    subtitle:
      'Verified pet food outlets, dog and cat accessories, aquarium supplies, and pet care stores across Vidisha.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Pet Shops in Vidisha', url: '/pet-shops-in-vidisha' },
    ],
    localities: ['Station Road', 'Civil Lines', 'Durga Nagar', 'Madhavganj', 'Tilak Chowk', 'Khariphatak', 'Bada Bazar'],
    editorialGuide: {
      overview:
        'Pet parents in Vidisha can source nutritious dog and cat food, grooming shampoos, collars, toys, and aquarium essentials directly from local pet shops. Every listed store on Vidisha City provides verified contact numbers, store address, and opening hours.',
      highlights: [
        {
          title: 'Nutritious Pet Food & Treats',
          description:
            'Find puppy, adult dog, and cat nutrition brands, calcium supplements, and healthy pet treats locally in Vidisha.',
        },
        {
          title: 'Collars, Beds & Toys',
          description:
            'Browse leashes, harnesses, grooming brushes, feeding bowls, pet beds, and everyday comfort accessories.',
        },
        {
          title: 'Aquarium & Bird Care Supplies',
          description:
            'Source fish food, aquarium filters, water conditioners, and bird seed mixes with guidance from local shopkeepers.',
        },
      ],
      localitiesAdvice:
        'Pet stores serve residential neighborhoods including Puranpura, Durga Nagar, Civil Lines, and Station Road with convenient pickup and local inquiry.',
      bookingAdvice:
        'Call or message the pet shop on WhatsApp beforehand to confirm availability of specific breed diets or aquarium equipment.',
    },
    faqs: [
      {
        question: 'Where can I buy dog food and pet accessories in Vidisha?',
        answer:
          'Verified pet shops listed on Vidisha City stock dog food, cat food, collars, toys, and grooming products across Vidisha.',
      },
      {
        question: 'Do pet shops in Vidisha carry aquarium and fish supplies?',
        answer:
          'Yes, local pet and aquarium stores carry fish food, filters, tanks, and care accessories; call the listed store directly to check stock.',
      },
    ],
    relatedSearches: [
      { label: 'All Shops in Vidisha', url: '/shops-in-vidisha' },
      { label: 'Grocery Shops in Vidisha', url: '/grocery-shops-in-vidisha' },
      { label: 'Station Road Businesses', url: '/locality/station-road' },
      { label: 'Browse by Locality', url: '/localities' },
    ],
  },

  cafes: {
    key: 'cafes',
    path: '/cafes-in-vidisha',
    categoryId: 'cat-restaurants',
    categorySlug: 'restaurants-and-cafes',
    categoryName: 'Cafes & Coffee Houses',
    matchCategoryIds: ['cat-cafes', 'cat-restaurants'],
    matchKeywords: ['cafe', 'coffee', 'bistro', 'espresso', 'rooftop cafe', 'tea', 'lounge', 'pizza', 'shakes'],
    iconName: 'Coffee',
    title: 'Cafes in Vidisha – Coffee Shops, Rooftop Cafes & Hangouts | Vidisha City',
    metaDescription:
      'Discover verified cafes in Vidisha, MP. Explore rooftop cafes, specialty coffee, shakes, pizza, and cozy hangout spots across Sanchi Road, Civil Lines & Station Road.',
    h1: 'Cafes, Coffee Shops & Rooftop Hangouts in Vidisha',
    subtitle:
      'Verified coffee houses, rooftop cafes, fast-food bistros, and student-friendly hangouts across Vidisha.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Cafes in Vidisha', url: '/cafes-in-vidisha' },
    ],
    localities: ['Sanchi Road', 'Civil Lines', 'Station Road', 'Shastri Nagar', 'Durga Nagar', 'Madhavganj'],
    editorialGuide: {
      overview:
        'Vidisha’s cafe culture has grown rapidly around Sanchi Road, Civil Lines, and Station Road. Students, families, and travelers visit local cafes for freshly brewed coffee, cold shakes, wood-fired snacks, rooftop seating, and relaxed group gatherings.',
      highlights: [
        {
          title: 'Rooftop & Ambience Seating',
          description:
            'Open-air rooftop lounges and cozy indoor cafes ideal for evening coffee, birthday celebrations, and weekend meetups.',
        },
        {
          title: 'Coffee, Shakes & Quick Bites',
          description:
            'Fresh cold coffee, mojitos, sandwiches, pasta, burgers, and pizzas prepared for dine-in and takeaway.',
        },
        {
          title: 'Group & Celebration Bookings',
          description:
            'Call or message cafe owners directly to reserve tables for small birthday parties or student get-togethers.',
        },
      ],
      localitiesAdvice:
        'Sanchi Road, Shastri Nagar, and Civil Lines feature popular modern cafes and rooftop bistros, while Station Road offers quick coffee and snack stops.',
      bookingAdvice:
        'Evening hours (6:00 PM to 10:00 PM) and weekends get busy—check timings or reserve group seating via phone or WhatsApp.',
    },
    faqs: [
      {
        question: 'Where are the best areas for cafes in Vidisha?',
        answer:
          'Sanchi Road, Shastri Nagar, Civil Lines, and Station Road host popular cafes, bistros, and rooftop dining spots in Vidisha.',
      },
      {
        question: 'Do cafes in Vidisha allow birthday or group table reservations?',
        answer:
          'Yes, many cafes in Vidisha accept advance table reservations for small celebrations; contact the cafe directly using the phone or WhatsApp button.',
      },
    ],
    relatedSearches: [
      { label: 'Restaurants in Vidisha', url: '/restaurants-in-vidisha' },
      { label: 'Hotels in Vidisha', url: '/hotels-in-vidisha' },
      { label: 'Bakeries & Sweets', url: '/category/bakeries-and-sweets' },
      { label: 'Sanchi Road Businesses', url: '/locality/sanchi-road' },
    ],
  },

  realEstate: {
    key: 'realEstate',
    path: '/real-estate-in-vidisha',
    categoryId: 'cat-real-estate',
    categorySlug: 'real-estate',
    categoryName: 'Real Estate',
    matchCategoryIds: ['cat-real-estate'],
    matchKeywords: ['real estate', 'property', 'property dealer', 'plot', 'flat', 'housing', 'broker', 'builder', 'colonizer'],
    iconName: 'Home',
    title: 'Real Estate in Vidisha – Property Dealers, Plots & Homes | Vidisha City',
    metaDescription:
      'Find verified real estate agents, property dealers, residential plots, flats, and commercial spaces in Vidisha, MP across Sanchi Road, Durga Nagar & Civil Lines.',
    h1: 'Real Estate Agents, Property Dealers & Plots in Vidisha',
    subtitle:
      'Verified property consultants, residential colony developers, commercial shop rentals, and land advisors in Vidisha.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Real Estate in Vidisha', url: '/real-estate-in-vidisha' },
    ],
    localities: ['Sanchi Road', 'Durga Nagar', 'Civil Lines', 'Station Road', 'Ahmedpur Road', 'Sherpura', 'Khariphatak'],
    editorialGuide: {
      overview:
        'Growing residential colonies and commercial corridors in Vidisha—especially along Sanchi Road, Ahmedpur Road, Durga Nagar, and Teela Khedi—drive steady demand for residential plots, independent houses, rental flats, and shop spaces. Verified property dealers help buyers inspect sites and verify documentation.',
      highlights: [
        {
          title: 'Residential Plots & Colonies',
          description:
            'Explore T&CP-approved residential plots, duplex homes, and developing housing colonies across expanding Vidisha wards.',
        },
        {
          title: 'Commercial Shops & Rentals',
          description:
            'Locate showroom spaces, office suites, warehouses, and retail shops for lease or purchase near Station Road and Madhavganj.',
        },
        {
          title: 'Documentation & Registry Guidance',
          description:
            'Connect directly with local real estate advisors to arrange site visits and coordinate RERA/municipal verification.',
        },
      ],
      localitiesAdvice:
        'Sanchi Road, Teela Khedi, and Ahmedpur Road see active residential plotting, while Station Road, Civil Lines, and Madhavganj lead commercial rentals.',
      bookingAdvice:
        'Always verify original title deeds, diversion papers, RERA/T&CP approvals, and municipal tax receipts before making any token payment.',
    },
    faqs: [
      {
        question: 'Which areas in Vidisha are popular for residential plots and homes?',
        answer:
          'Sanchi Road, Durga Nagar, Ahmedpur Road, Shastri Nagar, and Teela Khedi are popular residential growth corridors in Vidisha.',
      },
      {
        question: 'How can I contact property dealers in Vidisha directly?',
        answer:
          'Use the verified phone or WhatsApp contact options on listed real estate profiles to schedule a site visit without intermediaries.',
      },
    ],
    relatedSearches: [
      { label: 'Lawyers in Vidisha', url: '/lawyers-in-vidisha' },
      { label: 'Furniture Shops in Vidisha', url: '/furniture-shops-in-vidisha' },
      { label: 'Civil Lines Businesses', url: '/locality/civil-lines' },
      { label: 'All Shops in Vidisha', url: '/shops-in-vidisha' },
    ],
  },

  lawyers: {
    key: 'lawyers',
    path: '/lawyers-in-vidisha',
    categoryId: 'cat-lawyers',
    categorySlug: 'lawyers-and-advocates',
    categoryName: 'Lawyers and Advocates',
    matchCategoryIds: ['cat-lawyers'],
    matchKeywords: ['lawyer', 'advocate', 'legal', 'notary', 'district court', 'law firm', 'tax advocate', 'vakil'],
    iconName: 'Scale',
    title: 'Lawyers in Vidisha – Advocates, Legal Advisors & Notary | Vidisha City',
    metaDescription:
      'Find verified lawyers and advocates in Vidisha, MP for civil, criminal, property registry, family law, and tax matters near Vidisha District Court & Civil Lines.',
    h1: 'Lawyers, Advocates & Legal Consultants in Vidisha',
    subtitle:
      'Experienced civil, criminal, property documentation, family, and tax advocates serving Vidisha District Court.',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Categories', url: '/categories' },
      { name: 'Lawyers in Vidisha', url: '/lawyers-in-vidisha' },
    ],
    localities: ['Civil Lines', 'Collectorate Circle', 'Station Road', 'Madhavganj', 'Durga Nagar'],
    editorialGuide: {
      overview:
        'Residents and businesses in Vidisha frequently seek trusted legal counsel for property registry verification, civil disputes, family matters, bail and criminal defense, affidavits, and GST/income tax compliance near the District & Sessions Court in Civil Lines.',
      highlights: [
        {
          title: 'Property & Registry Verification',
          description:
            'Title search, sale deed drafting, mutation guidance, and legal due diligence before purchasing land or homes in Vidisha.',
        },
        {
          title: 'Civil, Family & Criminal Practice',
          description:
            'Representation and consultation at Vidisha District Court and Tehsil courts for civil suits, family matters, and litigation.',
        },
        {
          title: 'Notary, Agreements & Tax Advisory',
          description:
            'Rent agreements, affidavits, power of attorney drafting, GST registration, and business compliance consultation.',
        },
      ],
      localitiesAdvice:
        'Most advocate chambers and legal offices are concentrated around Civil Lines, District Court Road, and Collectorate Circle.',
      bookingAdvice:
        'Call ahead to schedule a chamber consultation after court hours (typically 4:30 PM – 8:00 PM) and carry relevant case or property documents.',
    },
    faqs: [
      {
        question: 'Where are lawyer chambers located in Vidisha?',
        answer:
          'Most advocates and notary offices operate near the District Court complex in Civil Lines and Collectorate Circle, Vidisha.',
      },
      {
        question: 'Can I consult a Vidisha lawyer for property paper verification?',
        answer:
          'Yes, civil and property advocates in Vidisha offer title verification and sale deed drafting services; contact a listed advocate directly to book a review.',
      },
    ],
    relatedSearches: [
      { label: 'Real Estate in Vidisha', url: '/real-estate-in-vidisha' },
      { label: 'Civil Lines Businesses', url: '/locality/civil-lines' },
      { label: 'Doctors in Vidisha', url: '/doctors-in-vidisha' },
      { label: 'All Shops in Vidisha', url: '/shops-in-vidisha' },
    ],
  },
};

export interface CategoryEditorialContent {
  overview: string;
  highlights: Array<{ title: string; description: string }>;
  localitiesAdvice: string;
  bookingAdvice: string;
  faqs: Array<{ question: string; answer: string }>;
}

const BUILTIN_CATEGORY_EDITORIALS: Record<string, CategoryEditorialContent> = {
  'cat-salons': {
    overview:
      'Beauty parlours, unisex hair salons, and bridal makeover studios in Vidisha offer hair styling, skin treatments, grooming packages, and wedding makeup across Civil Lines, Station Road, and Durga Nagar.',
    highlights: [
      { title: 'Bridal & Festive Makeup', description: 'HD and airbrush bridal packages, pre-bridal skincare, and saree draping.' },
      { title: 'Unisex Hair & Grooming', description: 'Haircuts, keratin, hair spa, beard styling, and facial treatments.' },
      { title: 'Hygienic Appointment Slots', description: 'Book weekend or wedding-season slots directly via phone or WhatsApp.' },
    ],
    localitiesAdvice: 'Civil Lines, Station Road, and Durga Nagar host modern unisex salons and bridal studios.',
    bookingAdvice: 'Reserve wedding and festival makeup dates several weeks in advance.',
    faqs: [
      { question: 'Do salons in Vidisha offer bridal makeup packages?', answer: 'Yes, several beauty studios in Vidisha provide bridal, engagement, and party makeup packages.' },
      { question: 'Can I book a salon appointment by phone?', answer: 'Yes, contact any listed salon directly using the phone or WhatsApp button on their profile.' },
    ],
  },
  'cat-bakeries': {
    overview:
      'Vidisha’s bakeries and traditional sweet shops serve fresh desi ghee mithai, morning jalebis, custom birthday cakes, pastries, namkeens, and festive gift hampers across Bada Bazar, Madhavganj, and Station Road.',
    highlights: [
      { title: 'Custom Birthday & Wedding Cakes', description: 'Eggless theme cakes, photo cakes, and freshly baked pastries.' },
      { title: 'Desi Ghee Sweets & Namkeen', description: 'Traditional Malwa and Bundelkhand sweets, kaju katli, laddoos, and dry-fruit hampers.' },
      { title: 'Bulk Festive & Event Orders', description: 'Direct phone ordering for wedding bhaji boxes and corporate gifting.' },
    ],
    localitiesAdvice: 'Bada Bazar and Station Road are iconic for traditional sweet shops, while Civil Lines and Durga Nagar feature modern cake bakeries.',
    bookingAdvice: 'Place custom cake orders 12–24 hours ahead for personalized designs.',
    faqs: [
      { question: 'Are 100% eggless cakes available in Vidisha bakeries?', answer: 'Yes, most bakeries in Vidisha specialize in fresh 100% eggless cakes and pastries.' },
      { question: 'Where can I buy traditional sweets in Vidisha?', answer: 'Bada Bazar, Madhavganj, and Station Road feature established sweet and namkeen shops.' },
    ],
  },
  'cat-schools': {
    overview:
      'Schools and educational institutions in Vidisha include CBSE, ICSE, and MP Board English and Hindi medium schools, pre-schools, and vocational academies serving families across Vidisha district.',
    highlights: [
      { title: 'CBSE & MP Board Campuses', description: 'Primary through senior secondary schooling with science, commerce, and humanities streams.' },
      { title: 'Pre-Schools & Playgroups', description: 'Early childhood learning centres in residential colonies like Durga Nagar and Civil Lines.' },
      { title: 'Direct Admission Inquiries', description: 'Contact school administration offices directly for prospectus, transport routes, and fee details.' },
    ],
    localitiesAdvice: 'Schools and playgroups operate across Civil Lines, Durga Nagar, Sanchi Road, and Sherpura.',
    bookingAdvice: 'Check admission timelines between January and April for upcoming academic sessions.',
    faqs: [
      { question: 'Which curriculum boards are available in Vidisha schools?', answer: 'Vidisha has schools affiliated with CBSE, MP Board, and kindergarten play-school programs.' },
      { question: 'How do I check school admission dates in Vidisha?', answer: 'Call the school office directly using the verified contact number on their Vidisha City profile.' },
    ],
  },
  'cat-gift-shops': {
    overview:
      'Gift shops and stationery stores in Vidisha offer personalized photo frames, bouquets, soft toys, wedding return gifts, school supplies, and decorative items across Tilak Chowk, Bada Bazar, and Station Road.',
    highlights: [
      { title: 'Personalized & Custom Gifts', description: 'Printed mugs, engraved keepsakes, photo frames, and festive gift hampers.' },
      { title: 'Greeting Cards, Toys & Florals', description: 'Birthday gifts, chocolates, artificial flowers, and children’s games.' },
      { title: 'Stationery & Office Supplies', description: 'Notebooks, art materials, and seasonal celebration decor.' },
    ],
    localitiesAdvice: 'Tilak Chowk, Bada Bazar, and Madhavganj are central spots for gift, toy, and stationery shopping.',
    bookingAdvice: 'Call ahead for same-day custom photo printing or gift hamper packing.',
    faqs: [
      { question: 'Can I order customized photo gifts in Vidisha?', answer: 'Yes, several gift shops in Vidisha provide personalized mug printing, framing, and custom hampers.' },
      { question: 'Where are gift and stationery markets in Vidisha?', answer: 'Tilak Chowk, Bada Bazar, and Station Road have multiple gift and stationery stores.' },
    ],
  },
  'cat-home-repair': {
    overview:
      'Home repair professionals in Vidisha provide electrical wiring, plumbing fixes, AC servicing, RO water purifier repair, carpentry, and painting across all city wards.',
    highlights: [
      { title: 'Electricians & Plumbers', description: 'Quick fault diagnosis, motor/pump servicing, pipe leaks, and inverter wiring.' },
      { title: 'AC & Appliance Technicians', description: 'Window and split AC servicing, gas refilling, fridge, and washing machine repairs.' },
      { title: 'Doorstep Service Across Vidisha', description: 'Call technicians directly for same-day home visits without middleman fees.' },
    ],
    localitiesAdvice: 'Technicians serve Station Road, Durga Nagar, Khariphatak, Civil Lines, Madhavganj, and surrounding colonies.',
    bookingAdvice: 'Mention your exact colony and appliance model when calling for faster service.',
    faqs: [
      { question: 'Do electricians and plumbers in Vidisha visit residential colonies?', answer: 'Yes, listed technicians provide doorstep service across all major Vidisha neighborhoods.' },
      { question: 'How can I book AC servicing in Vidisha?', answer: 'Call or WhatsApp listed repair technicians directly to schedule a home visit.' },
    ],
  },
  'cat-bike-repair': {
    overview:
      'Two-wheeler service centres and multi-brand bike mechanics in Vidisha handle periodic servicing, engine tuning, brake and clutch repair, puncture assistance, and genuine spare parts.',
    highlights: [
      { title: 'Multi-Brand Bike & Scooter Service', description: 'Oil change, chain-sprocket replacement, carburetor/FI cleaning, and brake servicing.' },
      { title: 'Genuine Spare Parts & Tyres', description: 'Original lubricants, batteries, tubeless tyres, and replacement components.' },
      { title: 'Quick Turnaround', description: 'Call workshops ahead to confirm slot availability and spare part stock.' },
    ],
    localitiesAdvice: 'Bike garages and spare-part markets operate along Station Road, Khariphatak, Sanchi Road, and Madhavganj.',
    bookingAdvice: 'Drop off your vehicle in morning hours for same-day periodic servicing.',
    faqs: [
      { question: 'Where are bike repair workshops located in Vidisha?', answer: 'Two-wheeler workshops are located along Station Road, Khariphatak, Sanchi Road, and Madhavganj.' },
      { question: 'Do Vidisha bike mechanics service scooters and EVs too?', answer: 'Yes, many workshops service petrol motorcycles and scooters; call ahead to check EV support.' },
    ],
  },
  'cat-automobile': {
    overview:
      'Automobile dealers in Vidisha include authorized four-wheeler showrooms, tractor agencies, pre-owned car dealers, and commercial vehicle centres along Sanchi Road and Station Road.',
    highlights: [
      { title: 'New Cars & Tractors', description: 'Authorized showrooms with test drives, vehicle finance, and insurance support.' },
      { title: 'Certified Pre-Owned Vehicles', description: 'Inspected used cars and exchange valuation services.' },
      { title: 'Accessories & Service Bays', description: 'Authorized periodic maintenance, wheel alignment, and genuine accessories.' },
    ],
    localitiesAdvice: 'Major automobile showrooms and tractor dealerships are situated along Sanchi Road and highway corridors.',
    bookingAdvice: 'Call showrooms in advance to schedule test drives or vehicle service appointments.',
    faqs: [
      { question: 'Where are car and tractor showrooms located in Vidisha?', answer: 'Most automobile and tractor dealerships are along Sanchi Road and nearby highway corridors.' },
      { question: 'Do automobile dealers in Vidisha assist with vehicle finance?', answer: 'Yes, dealerships typically facilitate bank and NBFC auto loans; contact them directly for current plans.' },
    ],
  },
  'cat-photography': {
    overview:
      'Photography studios and event teams in Vidisha specialize in wedding cinematography, pre-wedding shoots near Sanchi and Udayagiri, candid photography, passport photos, and event coverage.',
    highlights: [
      { title: 'Wedding & Pre-Wedding Shoots', description: 'Cinematic 4K coverage, drone videography, and traditional wedding albums.' },
      { title: 'Studio Portraits & Passport Photos', description: 'Quick studio photography, baby shoots, and photo framing.' },
      { title: 'Event & Corporate Coverage', description: 'Full photography and video production for social and cultural events.' },
    ],
    localitiesAdvice: 'Studios operate across Station Road, Madhavganj, Civil Lines, and Tilak Chowk.',
    bookingAdvice: 'Book wedding photography teams early during peak November–March marriage dates.',
    faqs: [
      { question: 'Do Vidisha photographers cover destination or Sanchi pre-wedding shoots?', answer: 'Yes, local photography studios frequently shoot weddings and pre-wedding sessions across Vidisha and Sanchi.' },
      { question: 'How can I review packages and availability?', answer: 'Contact listed studios directly on phone or WhatsApp for portfolio links and date availability.' },
    ],
  },
};

export function getCategoryEditorialContent(category: {
  id: string;
  name: string;
  description?: string;
  seoIntro?: string;
}): CategoryEditorialContent {
  if (BUILTIN_CATEGORY_EDITORIALS[category.id]) {
    return BUILTIN_CATEGORY_EDITORIALS[category.id];
  }
  const matchedSeoPage = Object.values(SEO_CATEGORY_PAGES).find((p) => p.categoryId === category.id);
  if (matchedSeoPage) {
    return {
      overview: matchedSeoPage.editorialGuide.overview,
      highlights: matchedSeoPage.editorialGuide.highlights,
      localitiesAdvice: matchedSeoPage.editorialGuide.localitiesAdvice,
      bookingAdvice: matchedSeoPage.editorialGuide.bookingAdvice,
      faqs: matchedSeoPage.faqs,
    };
  }
  const lower = category.name.toLowerCase();
  return {
    overview:
      category.seoIntro?.trim() ||
      category.description?.trim() ||
      `Explore verified ${lower} operating in Vidisha, Madhya Pradesh (PIN 464001). Compare local businesses, inspect addresses and opening hours, and connect directly by phone or WhatsApp.`,
    highlights: [
      {
        title: `Verified ${category.name} in Vidisha`,
        description: `Browse approved local providers in ${category.name} with confirmed physical addresses in Vidisha.`,
      },
      {
        title: 'Direct Phone & WhatsApp Contact',
        description: 'Reach business owners directly to check availability, pricing, and appointment or visiting hours.',
      },
      {
        title: 'Coverage Across Localities',
        description: 'Discover options around Station Road, Civil Lines, Durga Nagar, Madhavganj, Tilak Chowk, and Bada Bazar.',
      },
    ],
    localitiesAdvice: `Use the locality filter above to narrow ${lower} across Station Road, Civil Lines, Durga Nagar, Khariphatak, Madhavganj, and Bada Bazar.`,
    bookingAdvice: 'Call or message businesses directly before visiting to confirm timings and service availability.',
    faqs: [
      {
        question: `How do I contact verified ${lower} in Vidisha?`,
        answer: `Open any verified listing in ${category.name} to use the direct phone call, WhatsApp, or Google Maps directions buttons.`,
      },
      {
        question: `How can I list my ${lower} business on Vidisha City?`,
        answer: `Business owners in Vidisha can submit their establishment details on the List Your Business page for verification.`,
      },
    ],
  };
}
