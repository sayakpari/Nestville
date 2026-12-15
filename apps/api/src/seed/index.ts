import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import sharp from 'sharp';
import type { Types } from 'mongoose';
import { env, isProd } from '../config/env.js';
import {
  Agreement,
  ContactMessage,
  Enquiry,
  Institution,
  Property,
  Report,
  Review,
  User,
} from '../models/index.js';
import { getStorage, type StoredFile } from '../lib/storage.js';
import { canonicalAgreement, generateTerms, signatureHash } from '../services/agreementTerms.js';
import { recalcRating } from '../services/ratings.js';
import { INSTITUTIONS } from './institutions.js';
import { SAMPLE_PROPERTIES, type SampleSpec } from './properties.js';
import { PALETTES, SCENES, renderPlaceholder } from './placeholders.js';

export interface SeedOptions {
  log?: (msg: string) => void;
}

export const SEED_EMAILS = {
  admin: 'admin@nestville.dev',
  owners: ['owner1@nestville.dev', 'owner2@nestville.dev', 'owner3@nestville.dev'],
  tenants: ['tenant1@nestville.dev', 'tenant2@nestville.dev'],
} as const;

const DEV_DEFAULT_PASSWORD = 'Nestville@123';

/** apps/api, found by walking up from this file (works from src/ and from the dist/ bundle). */
function apiRoot(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 5; i++) {
    const pkg = path.join(dir, 'package.json');
    if (existsSync(pkg) && readFileSync(pkg, 'utf8').includes('"@nestville/api"')) return dir;
    dir = path.dirname(dir);
  }
  throw new Error('Could not find the apps/api folder');
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);
const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000);

const REVIEWERS = [
  'Sneha Banerjee',
  'Ishita Roy',
  'Moumita Paul',
  'Riya Chakraborty',
  'Tanisha Gupta',
  'Ankita Mondal',
  'Pooja Singh',
  'Debolina Saha',
  'Shreya Kundu',
  'Aditi Mishra',
  'Nandini Bose',
];

const REVIEW_TEXTS: Record<number, string[]> = {
  5: [
    'Felt like home from day one. The food is simple and fresh, and the caretaker really looks after us.',
    'Very safe and clean. Walking distance to college, so I never miss the first class.',
    'Great value for money. Rooms are cleaned regularly and the Wi-Fi works well for online classes.',
    'The owner is responsive and fixes things quickly. Would recommend it to juniors.',
    'Hot water in the mornings, tasty dinner and a peaceful study table. Exactly what I needed.',
    'Lady caretaker stays on site, CCTV at the gate, and the rules are clear. My parents were relieved.',
    'Lived here for two semesters. Rent and charges were exactly as listed, no surprises.',
    'Bus stop is two minutes away and the market is close. Very convenient for daily needs.',
    'Clean bathrooms and the rooms get good sunlight. The roommates were friendly too.',
    'Moving in was simple: the agreement was online and the owner gave the keys on time.',
    'Food menu changes every week and Sunday special is great. Felt well looked after.',
  ],
  4: [
    'Good place overall. Rooms are a little small but the location and food make up for it.',
    'Nice and quiet for studying. The gate timing is a bit strict, but that is expected.',
  ],
  3: ['Decent for the price, but the water supply in the mornings could be better.'],
};

/** Upload (or overwrite) the shared sample images once and return their URLs. */
async function uploadSampleMedia(log: (m: string) => void) {
  const storage = getStorage();
  const assets = path.join(apiRoot(), 'src', 'seed', 'assets');
  const carousel: StoredFile[] = [];
  for (let i = 1; i <= 15; i++) {
    const file = path.join(assets, 'carousel', `carousel-${String(i).padStart(2, '0')}.jpg`);
    if (!existsSync(file)) continue;
    const data = await sharp(file).resize({ width: 640 }).webp({ quality: 82 }).toBuffer();
    carousel.push(
      await storage.put(data, {
        contentType: 'image/webp',
        folder: 'samples',
        name: `carousel-${i}`,
      }),
    );
  }
  const placeholders: StoredFile[][] = []; // [palette][scene]
  for (let pi = 0; pi < PALETTES.length; pi++) {
    const row: StoredFile[] = [];
    for (const scene of SCENES) {
      const data = await renderPlaceholder(scene, pi);
      row.push(
        await storage.put(data, {
          contentType: 'image/webp',
          folder: 'samples',
          name: `ph-${scene}-${pi}`,
        }),
      );
    }
    placeholders.push(row);
  }
  const tours: StoredFile[] = [];
  for (const n of [1, 2]) {
    const file = path.join(assets, `tour-room-${n}.jpg`);
    if (!existsSync(file)) continue;
    tours.push(
      await storage.put(readFileSync(file), {
        contentType: 'image/jpeg',
        folder: 'samples',
        name: `tour-room-${n}`,
      }),
    );
  }
  log(
    `  images: ${carousel.length} carousel, ${placeholders.length * SCENES.length} generated, ${tours.length} panoramas (${storage.kind})`,
  );
  return { carousel, placeholders, tours };
}

function photosFor(
  index: number,
  media: Awaited<ReturnType<typeof uploadSampleMedia>>,
  status: string,
) {
  const palette = media.placeholders[index % media.placeholders.length] ?? [];
  const scenes = palette.length
    ? [0, 1, 2, 3, 4, 5].map((k) => palette[(index + k) % palette.length]!)
    : [];
  const cover = media.carousel[index];
  const list = cover ? [cover, ...scenes.slice(0, 3)] : scenes.slice(0, 4);
  return (status === 'draft' ? list.slice(0, 1) : list).map((m) => ({ url: m.url, key: m.key }));
}

function toPropertyDoc(
  spec: SampleSpec,
  index: number,
  ownerId: Types.ObjectId,
  institutionId: Types.ObjectId | undefined,
  media: Awaited<ReturnType<typeof uploadSampleMedia>>,
) {
  const status = spec.status ?? 'live';
  const wifi = spec.wifi !== undefined;
  const beds = spec.occ.reduce((s, o) => s + o[0], 0);
  return {
    ownerId,
    title: spec.title,
    description: spec.description,
    type: spec.type,
    brokerFree: true,
    space: spec.space,
    gender: spec.gender,
    highlights: spec.highlights,
    basics: spec.basics
      ? {
          guests: spec.basics[0],
          bedrooms: spec.basics[1],
          beds: spec.basics[2],
          bathrooms: spec.basics[3],
        }
      : {
          guests: beds,
          bedrooms: spec.occ.length,
          beds,
          bathrooms: Math.max(1, Math.ceil(beds / 4)),
        },
    occupancy: spec.occ.map(([sharing, rent, deposit, bedsAvailable]) => ({
      sharing,
      rent,
      deposit,
      bedsAvailable,
    })),
    address: {
      line1: `${10 + ((index * 7) % 80)}/${1 + (index % 4)}`,
      street: spec.street,
      landmark: spec.landmark,
      locality: spec.locality,
      city: spec.city ?? 'Kolkata',
      state: 'West Bengal',
      pin: spec.pin,
    },
    location: { type: 'Point', coordinates: [spec.lng, spec.lat] },
    nearestInstitutionId: institutionId ?? null,
    photos: photosFor(index, media, status),
    tour360: spec.tour
      ? media.tours.map((t, k) => ({
          url: t.url,
          key: t.key,
          roomLabel: k === 0 ? 'Bedroom' : 'Common area',
        }))
      : [],
    videoUrl: spec.videoUrl ?? null,
    rules: {
      closingTime: spec.closing,
      visitors: spec.visitors,
      overnightGuests: spec.visitors === 'any',
      smoking: false,
      alcohol: spec.type === 'flat',
      quietHours: spec.type === 'flat' ? undefined : '22:30 – 06:30',
      otherRules: spec.type === 'mess' ? ['Inform the mess manager before skipping a meal.'] : [],
    },
    security: {
      cctv: spec.security.includes('cctv'),
      guard: spec.security.includes('guard'),
      gatedEntry: spec.security.includes('gatedEntry'),
      biometricEntry: spec.security.includes('biometricEntry'),
      femaleCaretaker: spec.security.includes('femaleCaretaker'),
      fireExit: spec.security.includes('fireExit'),
    },
    utilities: {
      electricity: spec.electricity === 'included' ? 'included' : 'metered',
      ratePerUnit: spec.electricity === 'included' ? undefined : spec.electricity[1],
      inverterBackup: spec.inverter !== undefined,
      inverterCharge: spec.inverter,
      wifi,
      wifiCharge: spec.wifi === 'free' ? 0 : spec.wifi,
      water24x7: true,
    },
    food: { type: spec.food[0], mealsPerDay: spec.food[1], chargeMonthly: spec.food[2] },
    amenities: [...new Set(spec.amenities)],
    maintenanceMonthly: spec.maintenance ?? 0,
    nearby: spec.nearby.map(([kind, name, distanceKm]) => ({ kind, name, distanceKm })),
    status,
    verified: Boolean(spec.verified),
    views: status === 'live' ? 40 + ((index * 37) % 260) : 0,
    isSample: true,
    publishedAt: status === 'live' ? daysAgo(index * 2 + 1) : undefined,
  };
}

/** Fills the database with demo data. Safe to re-run: it replaces earlier sample data. */
export async function seedDatabase({ log = () => undefined }: SeedOptions = {}): Promise<void> {
  const started = Date.now();
  const password = env.SEED_PASSWORD ?? (isProd ? undefined : DEV_DEFAULT_PASSWORD);
  if (!password) throw new Error('Set SEED_PASSWORD before seeding a production database.');
  log('Seeding Nestville sample data…');

  await Promise.all(
    [User, Institution, Property, Enquiry, Agreement, Review, Report, ContactMessage].map((m) =>
      m.syncIndexes(),
    ),
  );

  // Institutions (upsert by short name).
  for (const i of INSTITUTIONS) {
    await Institution.updateOne(
      { shortName: i.shortName },
      {
        $set: {
          name: i.name,
          type: i.type,
          city: i.address.includes('Howrah') ? 'Howrah' : 'Kolkata',
          address: i.address,
          location: { type: 'Point', coordinates: [i.lng, i.lat] },
        },
      },
      { upsert: true },
    );
  }
  const institutions = new Map((await Institution.find().lean()).map((d) => [d.shortName, d]));
  const nsec = institutions.get('NSEC')!;
  const sectorV = institutions.get('Sector V')!;

  // Users (upsert by email; the password is reset to the seed password).
  const passwordHash = await bcrypt.hash(password, 12);
  const upsertUser = async (email: string, set: Record<string, unknown>) =>
    (await User.findOneAndUpdate(
      { email },
      { $set: { email, passwordHash, emailVerified: true, ...set } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    ))!;
  const admin = await upsertUser(SEED_EMAILS.admin, {
    name: 'Nestville Admin',
    role: 'admin',
    tenantProfile: null,
  });
  const ownerNames = ['Ananya Ghosh', 'Subrata Das', 'Mitali Sen'];
  const owners: Awaited<ReturnType<typeof upsertUser>>[] = [];
  for (const [k, email] of SEED_EMAILS.owners.entries()) {
    // Dummy numbers (9000000001…) so the "phone after enquiry" rule can be demoed.
    owners.push(
      await upsertUser(email, {
        name: ownerNames[k],
        role: 'owner',
        phone: `900000000${k + 1}`,
        tenantProfile: null,
      }),
    );
  }
  const tenant1 = await upsertUser(SEED_EMAILS.tenants[0], {
    name: 'Priya Sharma',
    role: 'tenant',
    phone: '9000000011',
    tenantProfile: {
      occupation: 'student',
      gender: 'female',
      institutionId: nsec._id,
      budgetMax: 6000,
    },
  });
  const tenant2 = await upsertUser(SEED_EMAILS.tenants[1], {
    name: 'Rahul Verma',
    role: 'tenant',
    phone: '9000000012',
    tenantProfile: {
      occupation: 'professional',
      gender: 'male',
      institutionId: sectorV._id,
      organisationName: 'Sector V IT company',
      budgetMax: 12000,
    },
  });
  const reviewers = [];
  for (const [k, name] of REVIEWERS.entries()) {
    reviewers.push(
      await upsertUser(`reviewer${String(k + 1).padStart(2, '0')}@nestville.dev`, {
        name,
        role: 'tenant',
        tenantProfile: { occupation: 'student', gender: 'female', institutionId: nsec._id },
      }),
    );
  }

  // Remove earlier sample data and everything attached to it.
  const oldIds = (await Property.find({ isSample: true }).select('_id').lean()).map((p) => p._id);
  await Promise.all([
    Enquiry.deleteMany({ propertyId: { $in: oldIds } }),
    Agreement.deleteMany({ propertyId: { $in: oldIds } }),
    Review.deleteMany({ propertyId: { $in: oldIds } }),
    Report.deleteMany({ propertyId: { $in: oldIds } }),
    Property.deleteMany({ _id: { $in: oldIds } }),
    ContactMessage.deleteMany({ email: /@example\.com$/ }),
  ]);

  // Properties.
  const media = await uploadSampleMedia(log);
  const docs = SAMPLE_PROPERTIES.map((spec, i) =>
    toPropertyDoc(spec, i, owners[spec.owner - 1]!._id, institutions.get(spec.near)?._id, media),
  );
  const inserted = await Property.insertMany(docs);
  // Spread creation dates out so "newest" sorting means something (createdAt is immutable in Mongoose).
  await Property.collection.bulkWrite(
    inserted.map((p, i) => ({
      updateOne: { filter: { _id: p._id }, update: { $set: { createdAt: daysAgo(i * 2 + 1) } } },
    })),
  );
  const bySlug = new Map(SAMPLE_PROPERTIES.map((s, i) => [s.slug, inserted[i]!]));
  const prop = (slug: string) => {
    const p = bySlug.get(slug);
    if (!p) throw new Error(`Unknown sample property ${slug}`);
    return p;
  };

  // Enquiries.
  const enquiry = async (
    slug: string,
    tenant: typeof tenant1,
    status: 'open' | 'replied' | 'closed',
    thread: [who: 'tenant' | 'owner', text: string][],
  ) => {
    const p = prop(slug);
    await Enquiry.create({
      propertyId: p._id,
      tenantId: tenant._id,
      ownerId: p.ownerId,
      status,
      messages: thread.map(([who, text], k) => ({
        from: who === 'tenant' ? tenant._id : p.ownerId,
        text,
        at: new Date(Date.now() - (thread.length - k) * 3_600_000 * 5),
      })),
    });
  };
  await enquiry('garia-annapurna-girls-pg', tenant1, 'replied', [
    ['tenant', 'Hi, is a bed in the 3-sharing room available from next month? I study at NSEC.'],
    ['owner', 'Yes, one bed is free from the 1st. You can visit any day between 10 am and 6 pm.'],
  ]);
  await enquiry('patuli-ladies-hostel', tenant1, 'open', [
    ['tenant', 'Does the hostel allow late entry on exam days if I inform the warden?'],
  ]);
  await enquiry('sector5-professionals-pg', tenant2, 'replied', [
    ['tenant', 'I work night shifts in Sector V. Is late-night entry really OK?'],
    ['owner', 'Yes, there is no curfew and entry is biometric, so you can come in at any time.'],
  ]);
  await enquiry('duttabad-boys-mess', tenant2, 'closed', [
    ['tenant', 'What time is dinner served?'],
    ['owner', 'Dinner is from 8:30 to 10 pm.'],
    ['tenant', 'Thanks, that works for me.'],
  ]);

  // Agreements, one in every state.
  type Party = typeof tenant1;
  const agreement = async (
    slug: string,
    tenant: Party,
    status: 'requested' | 'approved' | 'rejected' | 'signed' | 'cancelled',
    opts: {
      sharing?: number;
      startDaysAgo?: number;
      months?: number;
      cancelledBy?: 'tenant' | 'owner';
      reason?: string;
    } = {},
  ) => {
    const p = prop(slug);
    const option =
      p.occupancy.find((o) => o.sharing === opts.sharing) ?? p.occupancy[p.occupancy.length - 1]!;
    const base = {
      propertyId: p._id,
      ownerId: p.ownerId,
      tenantId: tenant._id,
      sharing: option.sharing,
      rent: option.rent,
      deposit: option.deposit ?? 0,
      startDate: opts.startDaysAgo !== undefined ? daysAgo(opts.startDaysAgo) : daysFromNow(14),
      durationMonths: opts.months ?? 11,
      noticeDays: 30,
    };
    const a = new Agreement({
      ...base,
      terms: generateTerms(p, { ...base, noticeDays: 30 }),
      status,
      rejectionReason:
        status === 'rejected' ? (opts.reason ?? 'The room is no longer available.') : undefined,
      cancelledBy:
        status === 'cancelled'
          ? opts.cancelledBy === 'owner'
            ? p.ownerId
            : tenant._id
          : undefined,
    });
    if (status === 'signed') {
      const canonical = canonicalAgreement(a);
      const tAt = new Date(base.startDate.getTime() - 3 * 86_400_000);
      const oAt = new Date(base.startDate.getTime() - 2 * 86_400_000);
      const owner = owners.find((o) => String(o._id) === String(p.ownerId))!;
      a.tenantSignature = {
        name: tenant.name,
        at: tAt,
        hash: signatureHash(canonical, tenant.name, tAt),
      };
      a.ownerSignature = {
        name: owner.name,
        at: oAt,
        hash: signatureHash(canonical, owner.name, oAt),
      };
    }
    await a.save();
    return a;
  };
  await agreement('garia-annapurna-girls-pg', tenant1, 'signed', { sharing: 3, startDaysAgo: 120 });
  await agreement('patuli-ladies-hostel', tenant1, 'requested', { sharing: 3 });
  await agreement('santoshpur-girls-pg', tenant1, 'cancelled', {
    sharing: 3,
    cancelledBy: 'tenant',
  });
  await agreement('sector5-professionals-pg', tenant2, 'signed', { sharing: 2, startDaysAgo: 45 });
  await agreement('duttabad-boys-mess', tenant2, 'approved', { sharing: 3 });
  await agreement('jadavpur-8b-pg', tenant2, 'rejected', { sharing: 2 });

  // Reviews: only from tenants with a signed agreement (the seed signs one for each reviewer).
  const review = async (slug: string, tenant: Party, rating: number, k: number, hidden = false) => {
    const texts = REVIEW_TEXTS[rating] ?? REVIEW_TEXTS[4]!;
    const created = await Review.create({
      propertyId: prop(slug)._id,
      tenantId: tenant._id,
      rating,
      text: texts[k % texts.length]!,
      status: hidden ? 'hidden' : 'visible',
    });
    // Spread the dates over the past months (createdAt is immutable through Mongoose).
    const at = daysAgo(12 + k * 17);
    await Review.collection.updateOne(
      { _id: created._id },
      { $set: { createdAt: at, updatedAt: at } },
    );
  };
  await review('garia-annapurna-girls-pg', tenant1, 5, 0);
  const plan: [slug: string, ratings: number[]][] = [
    ['garia-annapurna-girls-pg', [5, 5, 5, 4, 5, 5, 4, 5, 5, 5, 5]], // 12 reviews, avg 4.83: "Guest favourite"
    ['patuli-ladies-hostel', [5, 4, 5]],
    ['bijoygarh-girls-mess', [4, 3]],
    ['shibpur-girls-pg', [5, 4]],
  ];
  let r = 0;
  for (const [slug, ratings] of plan) {
    for (const [k, rating] of ratings.entries()) {
      const reviewer = reviewers[(r + k) % reviewers.length]!;
      await agreement(slug, reviewer, 'signed', { startDaysAgo: 200 + k * 10, months: 6 });
      await review(slug, reviewer, rating, k);
    }
    r += 3;
  }
  // One hidden review for the admin moderation queue (does not count towards the rating).
  const hiddenBy = reviewers[10]!;
  await agreement('college-street-boys-mess', hiddenBy, 'signed', { startDaysAgo: 300, months: 6 });
  await Review.create({
    propertyId: prop('college-street-boys-mess')._id,
    tenantId: hiddenBy._id,
    rating: 1,
    text: 'Call me for cheaper rooms elsewhere!!! (spam hidden by admin)',
    status: 'hidden',
  });
  await Promise.all(inserted.map((p) => recalcRating(p._id)));

  // A report and two contact messages for the admin screens.
  await Report.create({
    propertyId: prop('narendrapur-coed-pg')._id,
    reporterId: tenant2._id,
    reason: 'The photos look different from the actual rooms I saw on my visit.',
  });
  await ContactMessage.create([
    {
      name: 'Arjun Mehta',
      email: 'arjun@example.com',
      city: 'Kolkata',
      message: 'Can I list two PGs from one owner account?',
    },
    {
      name: 'Sanya Kapoor',
      email: 'sanya@example.com',
      mobile: '9000000099',
      city: 'Howrah',
      message: 'Please add more listings near IIEST Shibpur.',
    },
  ]);

  // Saved properties.
  await User.updateOne(
    { _id: tenant1._id },
    {
      $set: {
        savedProperties: [
          'garia-annapurna-girls-pg',
          'patuli-ladies-hostel',
          'bijoygarh-girls-mess',
        ].map((s) => prop(s)._id),
      },
    },
  );
  await User.updateOne(
    { _id: tenant2._id },
    {
      $set: {
        savedProperties: ['sector5-professionals-pg', 'duttabad-boys-mess'].map((s) => prop(s)._id),
      },
    },
  );

  const live = docs.filter((d) => d.status === 'live').length;
  log(
    `  ${INSTITUTIONS.length} institutions, ${inserted.length} properties (${live} live), ${6 + reviewers.length} users`,
  );
  log(
    `Seed finished in ${((Date.now() - started) / 1000).toFixed(1)} s. Sample logins (password: ${isProd ? 'the SEED_PASSWORD you set' : password}):`,
  );
  log(`  admin   ${admin.email}`);
  for (const o of owners) log(`  owner   ${o.email}`);
  log(`  tenant  ${tenant1.email}  (student, NSEC)`);
  log(`  tenant  ${tenant2.email}  (professional, Sector V)`);
}
