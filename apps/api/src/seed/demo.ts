// The two public demo accounts (DEMO_ACCOUNTS) and everything they own or take part in.
//
// seedDemo() is called by the full seed, and on its own by `npm run demo:reset`. It deletes
// only data that involves a demo account (their listings and anything attached to those, their
// enquiries, agreements, reviews and reports, and their saved list) and re-creates the seeded
// state. Other users and their data are not touched, except that a deleted demo listing is
// removed from anyone's saved list.
import bcrypt from 'bcrypt';
import type { Types } from 'mongoose';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@nestville/shared';
import {
  Agreement,
  Enquiry,
  Institution,
  Property,
  Report,
  Review,
  User,
} from '../models/index.js';
import type { PropertyDoc } from '../models/Property.js';
import { getStorage } from '../lib/storage.js';
import { recalcRating } from '../services/ratings.js';
import { SAMPLE_PROPERTIES } from './properties.js';
import {
  createAgreement,
  createEnquiry,
  daysAgo,
  isSampleMediaKey,
  toPropertyDoc,
  uploadSampleMedia,
  type SampleMedia,
} from './shared.js';

export interface DemoSeedOptions {
  log?: (msg: string) => void;
  /** Already-uploaded sample media (the full seed passes its own; reset uploads them again). */
  media?: SampleMedia;
}

const BCRYPT_COST = 12;

/** Upserts a demo user and puts its profile back to the seeded state. */
async function upsertDemoUser(email: string, set: Record<string, unknown>, passwordHash: string) {
  return (await User.findOneAndUpdate(
    { email },
    {
      $set: { email, passwordHash, emailVerified: true, isDemo: true, savedProperties: [], ...set },
      $unset: { resetTokenHash: 1, resetExpires: 1, verifyTokenHash: 1, verifyExpires: 1 },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  ))!;
}

/** Finds a non-demo sample listing by its seed slug (sample titles are unique). */
async function sampleBySlug(slug: string): Promise<PropertyDoc | null> {
  const spec = SAMPLE_PROPERTIES.find((s) => s.slug === slug);
  if (!spec) throw new Error(`Unknown sample property ${slug}`);
  return Property.findOne({ title: spec.title, isSample: true });
}

export async function seedDemo({ log = () => undefined, media }: DemoSeedOptions = {}) {
  const started = Date.now();
  const jntuh = await Institution.findOne({ shortName: 'JNTUH' }).lean();
  if (!jntuh) throw new Error('Run the full seed (npm run seed) once before resetting the demo.');

  // 1. Accounts, back to their seeded profile and the public demo password.
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, BCRYPT_COST);
  const owner = await upsertDemoUser(
    DEMO_ACCOUNTS.owner,
    { name: 'Demo Owner', role: 'owner', phone: '9000000021', tenantProfile: null },
    passwordHash,
  );
  const student = await upsertDemoUser(
    DEMO_ACCOUNTS.student,
    {
      name: 'Demo Student',
      role: 'tenant',
      phone: '9000000022',
      tenantProfile: {
        occupation: 'student',
        gender: 'male',
        institutionId: jntuh._id,
        budgetMax: 10000,
      },
    },
    passwordHash,
  );
  const demoIds = [owner._id, student._id];

  // 2. Remove everything that involves a demo account.
  const oldProps = await Property.find({ ownerId: owner._id }).select('_id photos tour360').lean();
  const oldIds = oldProps.map((p) => p._id);
  const uploaded = oldProps
    .flatMap((p) => [...(p.photos ?? []), ...(p.tour360 ?? [])])
    .map((m) => m.key)
    .filter((k): k is string => Boolean(k) && !isSampleMediaKey(k!));
  const reviewed = (await Review.distinct('propertyId', {
    tenantId: { $in: demoIds },
  })) as Types.ObjectId[];
  const involving = {
    $or: [
      { propertyId: { $in: oldIds } },
      { tenantId: { $in: demoIds } },
      { ownerId: { $in: demoIds } },
    ],
  };
  await Promise.all([
    Enquiry.deleteMany(involving),
    Agreement.deleteMany(involving),
    Review.deleteMany({
      $or: [{ propertyId: { $in: oldIds } }, { tenantId: { $in: demoIds } }],
    }),
    Report.deleteMany({
      $or: [{ propertyId: { $in: oldIds } }, { reporterId: { $in: demoIds } }],
    }),
    User.updateMany(
      { savedProperties: { $in: oldIds } },
      { $pull: { savedProperties: { $in: oldIds } } },
    ),
  ]);
  await Property.deleteMany({ _id: { $in: oldIds } });
  const storage = getStorage();
  await Promise.all(uploaded.map((k) => storage.remove(k).catch(() => undefined)));
  // Ratings of other listings the demo student had reviewed.
  await Promise.all(
    reviewed.filter((id) => !oldIds.some((o) => o.equals(id))).map((id) => recalcRating(id)),
  );

  // 3. The demo owner's listings.
  media ??= await uploadSampleMedia(log);
  const institutions = new Map(
    (await Institution.find().lean()).map((d) => [d.shortName, d._id as Types.ObjectId]),
  );
  const specs = SAMPLE_PROPERTIES.map((spec, index) => ({ spec, index })).filter(
    ({ spec }) => spec.owner === 'demo',
  );
  const inserted = await Property.insertMany(
    specs.map(({ spec, index }) =>
      toPropertyDoc(spec, index, owner._id, institutions.get(spec.near), media!),
    ),
  );
  await Property.collection.bulkWrite(
    inserted.map((p, k) => ({
      updateOne: {
        filter: { _id: p._id },
        update: { $set: { createdAt: daysAgo(specs[k]!.index * 2 + 1) } },
      },
    })),
  );
  const mine = new Map(specs.map(({ spec }, k) => [spec.slug, inserted[k]!]));
  const demoProp = (slug: string) => {
    const p = mine.get(slug);
    if (!p) throw new Error(`Unknown demo property ${slug}`);
    return p;
  };
  const kphb = demoProp('kphb-sai-boys-pg');
  const tarnaka = demoProp('tarnaka-girls-pg');
  const coliving = demoProp('gachibowli-coliving');

  // 4. Activity between the demo student and the demo owner, so both dashboards have something
  //    to act on: an agreement waiting for the student's signature, one waiting for the owner's
  //    approval, a replied and an open enquiry.
  await createEnquiry(kphb, student, 'replied', [
    ['tenant', 'Hi, is a bed in the 2-sharing room free from next month? I study at JNTU.'],
    ['owner', 'Yes, one bed is free from the 1st. Come and see it any evening after 5 pm.'],
    ['tenant', 'Great, I have sent an agreement request.'],
  ]);
  await createAgreement(kphb, student, owner, 'approved', { sharing: 2 });
  await createEnquiry(coliving, student, 'open', [
    [
      'tenant',
      'I have a 3-month summer internship in Gachibowli. Do you allow short stays, and is the AC charged separately?',
    ],
  ]);
  await createAgreement(coliving, student, owner, 'requested', { sharing: 2, months: 3 });

  // A sample tenant asking the demo owner about the Tarnaka PG.
  const priya = await User.findOne({ email: 'tenant1@nestville.dev' });
  if (priya) {
    await createEnquiry(tarnaka, priya, 'open', [
      ['tenant', 'I am joining Osmania University for my MSc. Is a 3-sharing bed available?'],
    ]);
  }

  // A finished stay with a sample owner, so the student has a signed agreement (PDF) and a review.
  const madhapur = await sampleBySlug('madhapur-professionals-pg');
  if (madhapur) {
    const sampleOwner = await User.findById(madhapur.ownerId).select('name').lean();
    if (sampleOwner) {
      await createAgreement(madhapur, student, sampleOwner, 'signed', {
        sharing: 2,
        startDaysAgo: 210,
        months: 6,
      });
      await Review.create({
        propertyId: madhapur._id,
        tenantId: student._id,
        rating: 4,
        text: 'Stayed here during my summer internship. Rooms were clean and the metro was close; dinner could have more variety.',
      });
      await recalcRating(madhapur._id);
    }
  }

  // Saved listings.
  const saved = [kphb._id, coliving._id, madhapur?._id].filter(Boolean);
  await User.updateOne({ _id: student._id }, { $set: { savedProperties: saved } });

  log(
    `Demo accounts ready in ${((Date.now() - started) / 1000).toFixed(1)} s (password: ${DEMO_PASSWORD}):`,
  );
  log(`  student ${student.email}`);
  log(`  owner   ${owner.email}  (${inserted.length} listings)`);
}
