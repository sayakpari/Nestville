import { Link } from 'react-router-dom';

const UPDATED = '15 December 2026';

interface Section {
  h: string;
  p: string[];
}

const TERMS: Section[] = [
  {
    h: 'What Nestville is',
    p: [
      'Nestville is a final-year B.Tech project of Netaji Subhash Engineering College that helps students and working professionals find a mess, PG or flat near their college or office, directly from owners, without brokers.',
      'Nestville does not own, inspect or manage any property and is not a party to any rental arrangement between a tenant and an owner.',
    ],
  },
  {
    h: 'Accounts',
    p: [
      'Give correct details when you sign up and keep your password private. You are responsible for what is done with your account.',
      'We may suspend accounts that post false listings, ask for brokerage, harass other users or misuse the service.',
    ],
  },
  {
    h: 'Listings (owners)',
    p: [
      'Owners must have the right to rent the place they list, and must describe it honestly: real photos, real rent, deposit and charges, and the actual rules.',
      'Listings may be reviewed before they go live, and an admin can reject or take down a listing that breaks these terms.',
      'Charging tenants a brokerage or a fee for using Nestville is not allowed.',
    ],
  },
  {
    h: 'Enquiries, agreements and payments',
    p: [
      'Messages and agreement requests are between the tenant and the owner. No money changes hands on Nestville.',
      'An agreement signed on Nestville is a digital record of agreed terms, not a registered rental deed. If you need a registered agreement, please get one made separately as required by law.',
      'Visit the place and check it before paying any deposit.',
    ],
  },
  {
    h: 'Reviews and reports',
    p: [
      'Only tenants with a signed agreement can review a place. Reviews must be honest and must not contain personal attacks or private information. Admins may hide reviews that break these rules.',
      'If something looks wrong, use "Report this listing" on the listing page.',
    ],
  },
  {
    h: 'Liability',
    p: [
      'Nestville is provided "as is". We try to keep information correct but cannot guarantee any listing, owner or tenant. To the extent the law allows, we are not liable for losses arising from arrangements made through the site.',
    ],
  },
];

const PRIVACY: Section[] = [
  {
    h: 'What we collect',
    p: [
      'Account details: name, email, password (stored only as a secure hash), phone number if you add one, and your role.',
      'Optional profile details that pre-fill searches: occupation, college or office, gender preference and budget.',
      'What you create: listings, photos, messages, agreement requests and signatures (typed name, time and a fingerprint of the terms), reviews and reports.',
      'Messages sent through the Contact form.',
    ],
  },
  {
    h: 'Who can see what',
    p: [
      'Listings show only the locality and an approximate location (within about 300 m). The full address and exact pin are shared only with tenants whose agreement the owner approves.',
      "An owner's phone number is shown to a tenant only after the tenant sends an enquiry. Phone numbers and emails appear in an agreement once the owner approves it.",
      'Reviews show your first name and the initial of your last name.',
    ],
  },
  {
    h: 'How we use it',
    p: [
      'To run the service: search, enquiries, agreements, emails about your account and agreements, and keeping the site safe (for example, rate limits and moderation).',
      'We do not sell your data or show third-party ads.',
    ],
  },
  {
    h: 'Services we use',
    p: [
      'Hosting and database providers, an image host for photos, and an email provider for account and agreement emails. Map tiles come from OpenStreetMap. Videos are loaded from YouTube (privacy-enhanced mode) or Vimeo only after you press play.',
    ],
  },
  {
    h: 'Cookies and storage',
    p: [
      'We use one essential cookie to keep you logged in (an httpOnly refresh token) and your browser’s local storage to remember your language. There are no tracking cookies.',
    ],
  },
  {
    h: 'Your choices',
    p: [
      'You can edit your profile, delete your listings, and ask us to delete your account through the Contact page. Some records, such as signed agreements, may be kept as long as needed for the other party’s records.',
    ],
  },
];

export default function LegalPage({ kind }: { kind: 'terms' | 'privacy' }) {
  const title = kind === 'terms' ? 'Terms & Conditions' : 'Privacy Policy';
  const sections = kind === 'terms' ? TERMS : PRIVACY;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-purple-700">{title}</h1>
      <p className="mt-1 text-sm text-gray-600">Last updated {UPDATED}</p>
      {sections.map((s) => (
        <section key={s.h} className="mt-8">
          <h2 className="text-xl font-semibold text-gray-900">{s.h}</h2>
          {s.p.map((p) => (
            <p key={p} className="mt-2 leading-relaxed text-gray-800">
              {p}
            </p>
          ))}
        </section>
      ))}
      <p className="mt-10 text-gray-800">
        Questions?{' '}
        <Link to="/contact" className="font-semibold text-purple-700 underline">
          Contact us
        </Link>
        .
      </p>
    </div>
  );
}
