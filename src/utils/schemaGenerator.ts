/**
 * Schema.org JSON-LD Structured Data Generator
 * Produces valid, Google-compliant structured data for LocalBusiness, WebSite, Breadcrumbs, etc.
 */

import { Business } from '../types';

export const SITE_URL = 'https://vidishacity.in';

/**
 * Maps category IDs or names to the most specific valid Schema.org LocalBusiness sub-type.
 */
export function getSchemaTypeForCategory(categoryId?: string, categorySlug?: string): string {
  const cat = `${categoryId || ''} ${categorySlug || ''}`.toLowerCase();

  if (cat.includes('bakery') || cat.includes('bakeries')) {
    return 'Bakery';
  }
  if (cat.includes('restaurant') || cat.includes('food')) {
    return 'Restaurant';
  }
  if (cat.includes('cafe') || cat.includes('coffee')) {
    return 'CafeOrCoffeeShop';
  }
  if (cat.includes('hotel') || cat.includes('resort') || cat.includes('lodge')) {
    return 'Hotel';
  }
  if (cat.includes('lawyer') || cat.includes('advocate') || cat.includes('legal')) {
    return 'LegalService';
  }
  if (cat.includes('real-estate') || cat.includes('real estate') || cat.includes('property')) {
    return 'RealEstateAgent';
  }
  if (cat.includes('pet')) {
    return 'PetStore';
  }
  if (cat.includes('medical-store') || cat.includes('pharmacy') || cat.includes('chemist')) {
    return 'Pharmacy';
  }
  if (cat.includes('doctor') || cat.includes('hospital') || cat.includes('clinic') || cat.includes('dentist')) {
    return 'MedicalBusiness';
  }
  if (cat.includes('salon') || cat.includes('beauty') || cat.includes('spa')) {
    return 'HealthAndBeautyBusiness';
  }
  if (cat.includes('gym') || cat.includes('fitness')) {
    return 'ExerciseGym';
  }
  if (cat.includes('school') || cat.includes('coaching') || cat.includes('education')) {
    return 'EducationalOrganization';
  }
  if (cat.includes('grocery') || cat.includes('supermarket')) {
    return 'GroceryStore';
  }
  if (cat.includes('furniture')) {
    return 'FurnitureStore';
  }
  if (cat.includes('clothing') || cat.includes('fashion')) {
    return 'ClothingStore';
  }
  if (cat.includes('mobile')) {
    return 'MobilePhoneStore';
  }
  if (cat.includes('electronics')) {
    return 'ElectronicsStore';
  }
  if (cat.includes('gift') || cat.includes('jewelry') || cat.includes('jewel') || cat.includes('store') || cat.includes('shop')) {
    return 'Store';
  }
  if (cat.includes('repair') || cat.includes('service') || cat.includes('cleaning') || cat.includes('plumb')) {
    return 'HomeAndConstructionBusiness';
  }
  if (cat.includes('bank') || cat.includes('finance') || cat.includes('insurance')) {
    return 'FinancialService';
  }
  if (cat.includes('auto') || cat.includes('car') || cat.includes('bike')) {
    return 'AutomotiveBusiness';
  }

  return 'LocalBusiness';
}

const DAY_NAME_MAP: Record<string, string> = {
  mon: 'Monday',
  monday: 'Monday',
  tue: 'Tuesday',
  tues: 'Tuesday',
  tuesday: 'Tuesday',
  wed: 'Wednesday',
  wednesday: 'Wednesday',
  thu: 'Thursday',
  thur: 'Thursday',
  thurs: 'Thursday',
  thursday: 'Thursday',
  fri: 'Friday',
  friday: 'Friday',
  sat: 'Saturday',
  saturday: 'Saturday',
  sun: 'Sunday',
  sunday: 'Sunday',
};

const ALL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function to24HourTime(hourStr: string, minuteStr: string, meridiem?: string): string | null {
  let hour = parseInt(hourStr, 10);
  const minute = parseInt(minuteStr || '0', 10);
  if (Number.isNaN(hour) || Number.isNaN(minute) || minute < 0 || minute > 59) return null;

  if (meridiem) {
    const m = meridiem.toUpperCase();
    if (hour < 1 || hour > 12) return null;
    if (m === 'AM' && hour === 12) hour = 0;
    if (m === 'PM' && hour !== 12) hour += 12;
  } else if (hour < 0 || hour > 23) {
    return null;
  }

  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function parseOpeningHoursToSpecs(
  openingHoursStr: string,
  weeklyOff?: string
): { openingHours?: string; openingHoursSpecification?: Array<Record<string, any>> } {
  const raw = openingHoursStr.trim();
  if (!raw) return {};

  // Already valid Schema.org compact syntax (e.g. "Mo-Sa 09:00-20:30")
  if (/^(Mo|Tu|We|Th|Fr|Sa|Su)([-,](Mo|Tu|We|Th|Fr|Sa|Su))*\s+\d{2}:\d{2}-\d{2}:\d{2}$/i.test(raw)) {
    return { openingHours: raw };
  }

  // Resolve open days excluding verified weeklyOff day(s)
  let openDays = [...ALL_DAYS];
  if (weeklyOff && !/^(none|open|all|no|nil|-)/i.test(weeklyOff.trim())) {
    const offTokens = weeklyOff
      .toLowerCase()
      .split(/[,/&]+|\s+/)
      .map((t) => DAY_NAME_MAP[t.trim()])
      .filter(Boolean);
    if (offTokens.length > 0 && offTokens.length < ALL_DAYS.length) {
      openDays = ALL_DAYS.filter((d) => !offTokens.includes(d));
    }
  }

  // Handle "24 Hours" / "Open 24 Hours"
  if (/24\s*hours|24x7|24\/7/i.test(raw)) {
    return {
      openingHoursSpecification: [
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: openDays,
          opens: '00:00',
          closes: '23:59',
        },
      ],
    };
  }

  // Parse ranges like "09:00 AM - 08:30 PM", "9:30 AM to 9 PM", "09:00 - 21:00"
  const rangeMatch = raw.match(
    /(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i
  );
  if (rangeMatch) {
    const opens = to24HourTime(rangeMatch[1], rangeMatch[2] || '00', rangeMatch[3]);
    const closes = to24HourTime(rangeMatch[4], rangeMatch[5] || '00', rangeMatch[6]);
    if (opens && closes) {
      return {
        openingHoursSpecification: [
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: openDays,
            opens,
            closes,
          },
        ],
      };
    }
  }

  return {};
}

/**
 * Builds Schema.org LocalBusiness (or specific subtype) JSON-LD using only verified business fields.
 */
export function buildLocalBusinessSchema(business: Business): Record<string, any> {
  const schemaType = getSchemaTypeForCategory(business.categoryId, business.categorySlug);
  const slugOrId = (business.slug || business.id).trim();
  const businessUrl = `${SITE_URL}/business/${slugOrId}`;

  const verifiedImages = Array.from(
    new Set(
      [business.coverImageUrl, business.logoUrl, ...(business.gallery || [])]
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter((u) => u.startsWith('http://') || u.startsWith('https://'))
    )
  );

  const phone = (business.phone || business.whatsapp || '').trim();
  const email = business.email && business.email.includes('@') ? business.email.trim() : '';
  const rawLocality = (business.locality || 'Vidisha').trim();
  const addressLocality = /vidisha/i.test(rawLocality) ? rawLocality : `${rawLocality}, Vidisha`;

  const address: Record<string, any> = {
    '@type': 'PostalAddress',
    addressLocality,
    addressRegion: 'Madhya Pradesh',
    postalCode: '464001',
    addressCountry: 'IN',
  };
  if (business.address && business.address.trim()) {
    address.streetAddress = business.address.trim();
  }

  const schema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': schemaType,
    '@id': `${businessUrl}#business`,
    name: business.name,
    description: business.description,
    url: businessUrl,
    ...(phone ? { telephone: phone } : {}),
    ...(email ? { email } : {}),
    ...(verifiedImages.length === 1 ? { image: verifiedImages[0] } : verifiedImages.length > 1 ? { image: verifiedImages } : {}),
    address,
    areaServed: {
      '@type': 'City',
      name: 'Vidisha',
      containedInPlace: {
        '@type': 'State',
        name: 'Madhya Pradesh',
      },
    },
  };

  if (
    business.coordinates &&
    typeof business.coordinates.lat === 'number' &&
    typeof business.coordinates.lng === 'number' &&
    Number.isFinite(business.coordinates.lat) &&
    Number.isFinite(business.coordinates.lng) &&
    (business.coordinates.lat !== 0 || business.coordinates.lng !== 0)
  ) {
    schema.geo = {
      '@type': 'GeoCoordinates',
      latitude: business.coordinates.lat,
      longitude: business.coordinates.lng,
    };
  }

  if (business.priceRange && business.priceRange.trim()) {
    schema.priceRange = business.priceRange.trim();
  }

  if (
    typeof business.rating === 'number' &&
    business.rating > 0 &&
    typeof business.reviewCount === 'number' &&
    business.reviewCount > 0
  ) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: business.rating,
      reviewCount: business.reviewCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  if (typeof business.openingHours === 'string' && business.openingHours.trim()) {
    const parsedHours = parseOpeningHoursToSpecs(business.openingHours, business.weeklyOff);
    if (parsedHours.openingHours) {
      schema.openingHours = parsedHours.openingHours;
    }
    if (parsedHours.openingHoursSpecification) {
      schema.openingHoursSpecification = parsedHours.openingHoursSpecification;
    }
  } else if (business.openingHours && typeof business.openingHours === 'object') {
    const specs = Object.entries(business.openingHours)
      .filter(([, hrs]) => hrs && !hrs.isClosed && hrs.open && hrs.close)
      .map(([day, hrs]) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: DAY_NAME_MAP[day.toLowerCase()] || day,
        opens: hrs.open,
        closes: hrs.close,
      }));
    if (specs.length > 0) {
      schema.openingHoursSpecification = specs;
    }
  }

  const sameAsUrls = Array.from(
    new Set(
      [
        business.websiteUrl,
        business.socialLinks?.facebook,
        business.socialLinks?.instagram,
        business.socialLinks?.youtube,
      ]
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter((u) => u.startsWith('http://') || u.startsWith('https://'))
    )
  );
  if (sameAsUrls.length > 0) {
    schema.sameAs = sameAsUrls;
  }

  const mapUrl = business.mapUrl ? business.mapUrl.trim() : '';
  if (mapUrl.startsWith('http://') || mapUrl.startsWith('https://')) {
    schema.hasMap = mapUrl;
  }

  // Genuine products/services catalog (never fabricated)
  const offerItems: Array<Record<string, any>> = [];
  const seenItemNames = new Set<string>();

  if (business.catalog && business.catalog.length > 0) {
    business.catalog.forEach((item) => {
      if (!item?.name || !item.name.trim()) return;
      const cleanName = item.name.trim();
      seenItemNames.add(cleanName.toLowerCase());
      const offer: Record<string, any> = {
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Product',
          name: cleanName,
          ...(item.description && item.description.trim() ? { description: item.description.trim() } : {}),
        },
      };
      if (typeof item.price === 'number' && Number.isFinite(item.price)) {
        offer.price = item.price;
        offer.priceCurrency = 'INR';
      }
      offerItems.push(offer);
    });
  }

  if (business.services && business.services.length > 0) {
    business.services.forEach((serviceName) => {
      if (!serviceName || !serviceName.trim()) return;
      const cleanName = serviceName.trim();
      if (seenItemNames.has(cleanName.toLowerCase())) return;
      seenItemNames.add(cleanName.toLowerCase());
      offerItems.push({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: cleanName,
        },
      });
    });
  }

  if (offerItems.length > 0) {
    schema.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: `${business.name} Products & Services`,
      itemListElement: offerItems,
    };
  }

  return schema;
}

/**
 * Builds Schema.org BreadcrumbList JSON-LD
 */
export function buildBreadcrumbSchema(items: Array<{ name: string; url: string }>): Record<string, any> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`,
    })),
  };
}

/**
 * Builds Schema.org ItemList JSON-LD for category listing pages
 */
export function buildItemListSchema(
  listName: string,
  items: Array<{ name: string; url: string }>
): Record<string, any> {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: listName,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      url: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`,
    })),
  };
}

/**
 * Builds Schema.org FAQPage JSON-LD
 */
export function buildFAQSchema(faqs: Array<{ question: string; answer: string }>): Record<string, any> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

/**
 * Builds Schema.org WebSite & Organization structured data using verified platform details.
 */
export function buildWebSiteSchema(): Record<string, any> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: 'VIDISHACITY BUSINESS',
        alternateName: 'VidishaCity Business',
        description: 'Connecting Vidisha with Local Businesses. Discover the best shops, restaurants, hotels, doctors, coaching classes, gyms and local services in Vidisha, Madhya Pradesh.',
        publisher: {
          '@id': `${SITE_URL}/#organization`,
        },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${SITE_URL}/search?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
        inLanguage: 'en-IN',
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'VIDISHACITY BUSINESS',
        url: `${SITE_URL}/`,
        email: 'contact@vidishacity.in',
        telephone: '+91-7000845940',
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/logo.png`,
          width: 512,
          height: 512,
        },
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Vidisha',
          addressRegion: 'Madhya Pradesh',
          postalCode: '464001',
          addressCountry: 'IN',
        },
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: '+91-7000845940',
          email: 'contact@vidishacity.in',
          contactType: 'customer support',
          areaServed: 'IN',
          availableLanguage: ['English', 'Hindi'],
        },
        areaServed: {
          '@type': 'City',
          name: 'Vidisha',
          containedInPlace: {
            '@type': 'State',
            name: 'Madhya Pradesh',
          },
        },
      },
    ],
  };
}

/**
 * Builds Schema.org CollectionPage + ItemList JSON-LD for locality directory pages
 */
export function buildLocalityPageSchema(
  localityName: string,
  pagePath: string,
  description: string,
  businesses: Array<{ name: string; url: string }>
): Record<string, any> {
  const fullUrl = `${SITE_URL}${pagePath}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${fullUrl}#webpage`,
        url: fullUrl,
        name: `Businesses in ${localityName}, Vidisha`,
        description,
        about: {
          '@type': 'Place',
          name: `${localityName}, Vidisha`,
          address: {
            '@type': 'PostalAddress',
            addressLocality: localityName,
            addressRegion: 'Madhya Pradesh',
            postalCode: '464001',
            addressCountry: 'IN',
          },
        },
        inLanguage: 'en-IN',
      },
      {
        '@type': 'ItemList',
        name: `Verified Businesses in ${localityName}, Vidisha`,
        itemListElement: businesses.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.name,
          url: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`,
        })),
      },
    ],
  };
}

/**
 * Combines multiple Schema.org objects into a single deduplicated @graph without nested @context keys.
 */
export function buildGraphSchema(...schemas: Array<Record<string, any> | null | undefined>): Record<string, any> {
  const graph: Array<Record<string, any>> = [];
  const seenIds = new Set<string>();

  const pushNode = (node: Record<string, any>) => {
    if (!node || typeof node !== 'object') return;
    const { '@context': _ignored, ...rest } = node;
    const nodeId = typeof rest['@id'] === 'string' ? rest['@id'].trim() : '';
    if (nodeId) {
      if (seenIds.has(nodeId)) return;
      seenIds.add(nodeId);
    }
    graph.push(rest);
  };

  for (const s of schemas) {
    if (!s) continue;
    if (Array.isArray(s['@graph'])) {
      s['@graph'].forEach(pushNode);
    } else {
      pushNode(s);
    }
  }
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
