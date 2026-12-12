import { LocalityConfig } from '../types';
import { toSlug, normalizeLocalityName } from '../utils/seoHelpers';

/**
 * Core Vidisha Locality Pages with unique, genuine local context.
 * No fake claims or keyword stuffing — each entry provides helpful geographic & market info.
 */
export const CORE_LOCALITIES: LocalityConfig[] = [
  {
    id: 'loc-station-road',
    name: 'Station Road',
    slug: 'station-road',
    h1: 'Shops & Businesses in Station Road, Vidisha',
    seoTitle: 'Station Road Vidisha – Shops, Restaurants, Hotels & Services | Vidisha City',
    seoDescription:
      'Explore verified shops, family restaurants, hotels, clinics, mobile stores, and coaching centres on Station Road, Vidisha (MP 464001) with addresses and phone numbers.',
    description:
      'Vidisha’s primary commercial thoroughfare near the Railway Junction, hosting hotels, family restaurants, electronics showrooms, clinics, and coaching centres.',
    seoIntro:
      'Station Road is one of Vidisha’s busiest commercial corridors connecting Vidisha Railway Station to the heart of the city. Visitors and residents frequent Station Road for family dining, traveler accommodations, mobile and electronics showrooms, medical consultations, and student services.',
    landmarks: ['Vidisha Railway Station', 'Overbridge Chowk', 'Main Bus Stand Road'],
    pincode: '464001',
    isActive: true,
    isCore: true,
  },
  {
    id: 'loc-durga-nagar',
    name: 'Durga Nagar',
    slug: 'durga-nagar',
    h1: 'Shops & Businesses in Durga Nagar, Vidisha',
    seoTitle: 'Durga Nagar Vidisha – Local Shops, Clinics & Services | Vidisha City',
    seoDescription:
      'Find verified local shops, grocery stores, medical clinics, fitness gyms, and daily services in Durga Nagar, Vidisha, Madhya Pradesh.',
    description:
      'A growing residential and neighborhood market area in Vidisha offering daily groceries, pharmacies, clinics, fitness centres, and household services.',
    seoIntro:
      'Durga Nagar serves a large residential community in Vidisha with convenient neighborhood shopping and essential services. From daily grocery needs and pharmacies to fitness gyms, salons, and home repair technicians, Durga Nagar businesses cater to everyday family requirements.',
    landmarks: ['Durga Nagar Chauraha', 'Durga Temple Area', 'Residential Sectors'],
    pincode: '464001',
    isActive: true,
    isCore: true,
  },
  {
    id: 'loc-khariphatak',
    name: 'Khariphatak',
    slug: 'khariphatak',
    h1: 'Shops & Businesses in Khariphatak, Vidisha',
    seoTitle: 'Khariphatak Vidisha – Shops, Markets & Local Services | Vidisha City',
    seoDescription:
      'Discover verified shops, eateries, medical stores, hardware, and local businesses in Khariphatak, Vidisha, MP with contact details and directions.',
    description:
      'A well-connected commercial and transit hub in Vidisha known for retail shops, eateries, clinics, and essential trade services.',
    seoIntro:
      'Khariphatak is a vital transit and market junction in Vidisha connecting major residential neighborhoods and highway routes. Local shoppers visit Khariphatak for retail stores, food outlets, pharmacies, repair workshops, and neighborhood services.',
    landmarks: ['Khariphatak Crossing', 'Khariphatak Road', 'Railway Crossing Market'],
    pincode: '464001',
    isActive: true,
    isCore: true,
  },
  {
    id: 'loc-madhavganj',
    name: 'Madhavganj',
    slug: 'madhavganj',
    h1: 'Shops & Businesses in Madhavganj, Vidisha',
    seoTitle: 'Madhavganj Vidisha – Shops, Markets, Clothing & Services | Vidisha City',
    seoDescription:
      'Browse verified businesses, retail shops, clothing stores, electronics dealers, and services in Madhavganj, Vidisha, Madhya Pradesh.',
    description:
      'A central Vidisha business district known for established retail stores, textile traders, pharmacies, and neighborhood markets.',
    seoIntro:
      'Madhavganj sits at the center of Vidisha’s traditional trade and retail activity. Known for established merchants, clothing and footwear stores, general merchandise, and accessible services, Madhavganj connects shoppers across old and new Vidisha.',
    landmarks: ['Madhavganj Chauraha', 'Central Market Lanes'],
    pincode: '464001',
    isActive: true,
    isCore: true,
  },
  {
    id: 'loc-tilak-chowk',
    name: 'Tilak Chowk',
    slug: 'tilak-chowk',
    h1: 'Shops & Businesses in Tilak Chowk, Vidisha',
    seoTitle: 'Tilak Chowk Vidisha – Shops, Hardware, Retail & Services | Vidisha City',
    seoDescription:
      'Find verified shops, retail showrooms, hardware, mobile dealers, and local businesses at Tilak Chowk, Vidisha (MP 464001).',
    description:
      'A prominent landmark square and retail market in Vidisha featuring established merchants, hardware, clothing, and specialty stores.',
    seoIntro:
      'Tilak Chowk is one of Vidisha’s historic market squares, bustling with retail shoppers throughout the day. The area houses longtime family-run shops, garment merchants, electronics outlets, sweets, and trade suppliers.',
    landmarks: ['Tilak Chowk Square', 'Main Bazaar Link Road'],
    pincode: '464001',
    isActive: true,
    isCore: true,
  },
  {
    id: 'loc-bada-bazar',
    name: 'Bada Bazar',
    slug: 'bada-bazar',
    h1: 'Shops & Businesses in Bada Bazar, Vidisha',
    seoTitle: 'Bada Bazar Vidisha – Clothing, Jewelry, Sweets & Wholesale Shops | Vidisha City',
    seoDescription:
      'Explore Bada Bazar, Vidisha’s historic shopping market for sarees, bridal wear, jewelry, sweets, groceries, and household goods with verified business contacts.',
    description:
      'Vidisha’s iconic traditional shopping hub famous for Chanderi sarees, bridal wear, jewelry, festive sweets, and wholesale markets.',
    seoIntro:
      'Bada Bazar is the historic commercial heart of Vidisha. Known across the district for wedding shopping, Chanderi and traditional sarees, gold and silver jewelers, festive mithai, and household wholesale markets, Bada Bazar attracts shoppers from across Vidisha district.',
    landmarks: ['Bada Bazar Main Market', 'Sarafa Market', 'Kapda Market'],
    pincode: '464001',
    isActive: true,
    isCore: true,
  },
  {
    id: 'loc-civil-lines',
    name: 'Civil Lines',
    slug: 'civil-lines',
    h1: 'Shops & Businesses in Civil Lines, Vidisha',
    seoTitle: 'Civil Lines Vidisha – Clinics, Hotels, Cafes, Gyms & Services | Vidisha City',
    seoDescription:
      'Discover verified doctors, hotels, cafes, fitness gyms, coaching centres, and businesses in Civil Lines, Vidisha, Madhya Pradesh.',
    description:
      'A well-planned administrative and commercial locality in Vidisha featuring hotels, healthcare clinics, cafes, gyms, and professional services.',
    seoIntro:
      'Civil Lines is Vidisha’s prominent administrative and upscale residential-commercial zone located close to district offices and major roads. It is preferred for comfortable hotels, modern cafes, medical clinics, fitness studios, and professional offices.',
    landmarks: ['Collectorate Area', 'District Court Road', 'Civil Lines Main Road'],
    pincode: '464001',
    isActive: true,
    isCore: true,
  },
];

/**
 * Additional known Vidisha localities so dynamic locality pages also get helpful defaults
 * even before an admin customizes their SEO fields.
 */
export const SUPPLEMENTAL_LOCALITY_INFO: Record<string, Partial<LocalityConfig>> = {
  sherpura: {
    description: 'A residential and local service neighborhood in Vidisha with grocery stores, clinics, and neighborhood shops.',
    landmarks: ['Sherpura Main Road'],
  },
  'sanchi-road': {
    description: 'Major highway corridor connecting Vidisha toward UNESCO World Heritage Sanchi Stupa, hosting hotels, showrooms, and dining.',
    landmarks: ['Sanchi Stupa Highway', 'Bypass Junction'],
  },
  'ahmedpur-road': {
    description: 'Growing commercial and residential stretch in Vidisha with cafes, fitness centres, and retail outlets.',
    landmarks: ['Ahmedpur Chauraha'],
  },
  'neem-tal': {
    description: 'Central Vidisha locality near historic landmarks, schools, and local service establishments.',
    landmarks: ['Neem Tal Park Area'],
  },
  'venkatesh-market': {
    description: 'Focused retail and shopping complex area in Vidisha offering electronics, garments, and specialty stores.',
    landmarks: ['Venkatesh Shopping Complex'],
  },
  'collectorate-circle': {
    description: 'Administrative center of Vidisha surrounded by hotels, stationery, legal services, and restaurants.',
    landmarks: ['District Collectorate Office'],
  },
  'shastri-nagar': {
    description: 'Prominent medical and residential hub in Vidisha known for specialist clinics, diagnostic labs, and pharmacies.',
    landmarks: ['Shastri Nagar Medical Hub'],
  },
  'mukharji-nagar': {
    description: 'Education and coaching hub in Vidisha featuring competitive exam institutes, study libraries, and clinics.',
    landmarks: ['Mukharji Nagar Coaching Zone'],
  },
};

/**
 * Builds a complete LocalityConfig from either core data, admin-saved config, or a plain locality string.
 */
export function buildLocalityConfig(nameOrSlug: string, savedConfigs: LocalityConfig[] = []): LocalityConfig {
  const slug = toSlug(nameOrSlug);
  const norm = normalizeLocalityName(nameOrSlug);

  const savedMatch = savedConfigs.find(
    (c) => toSlug(c.slug || c.name) === slug || normalizeLocalityName(c.name) === norm
  );
  const coreMatch = CORE_LOCALITIES.find(
    (c) => c.slug === slug || normalizeLocalityName(c.name) === norm
  );

  if (savedMatch) {
    return {
      ...coreMatch,
      ...savedMatch,
      slug: savedMatch.slug || coreMatch?.slug || slug,
      pincode: savedMatch.pincode || coreMatch?.pincode || '464001',
    };
  }

  if (coreMatch) {
    return coreMatch;
  }

  const displayName = nameOrSlug.includes('-')
    ? nameOrSlug
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ')
    : nameOrSlug.trim();

  const supplemental = SUPPLEMENTAL_LOCALITY_INFO[slug] || {};

  return {
    id: `loc-${slug}`,
    name: displayName,
    slug,
    h1: `Shops & Businesses in ${displayName}, Vidisha`,
    seoTitle: `${displayName} Vidisha – Verified Shops, Services & Businesses | Vidisha City`,
    seoDescription: `Explore verified local shops, businesses, and services in ${displayName}, Vidisha, Madhya Pradesh with addresses, hours, and contact numbers.`,
    description:
      supplemental.description ||
      `Local shops, businesses, and essential services operating in ${displayName}, Vidisha, Madhya Pradesh.`,
    seoIntro:
      supplemental.description ||
      `Find verified shops, service providers, and local businesses located in ${displayName}, Vidisha (464001). Browse listings by category, check business hours, and connect directly by phone or WhatsApp.`,
    landmarks: supplemental.landmarks || [displayName, 'Vidisha (464001)'],
    pincode: '464001',
    isActive: true,
    isCore: false,
  };
}
