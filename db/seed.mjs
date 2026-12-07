import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import bcrypt from 'bcryptjs';
import { getPool, ensureSchema, refreshSiteStatsSnapshot } from '../api/_lib/db.js';

const DEFAULT_EXAMS = [
  {
    slug: 'jee-main',
    name: 'JEE Main 2026',
    full_name: 'Joint Entrance Examination (Main)',
    conducting_body: 'National Testing Agency (NTA)',
    stream: 'Engineering',
    level: 'National',
    mode: 'Computer Based Test (CBT)',
    exam_date: 'Jan 24 - Apr 12, 2026',
    reg_deadline: 'Mar 02, 2026',
    eligibility: '10+2 with Physics, Chemistry & Mathematics (75% aggregate or top 20 percentile).',
    duration: '3 Hours (180 Minutes)',
    accepting_colleges_count: '32 NITs, 26 IIITs, 33 GFTIs & 1000+ Universities',
    syllabus: 'Physics, Chemistry, and Mathematics (Class 11 & 12).',
    exam_pattern: 'Section A: 20 MCQs, Section B: 10 Numerical Questions (attempt 5). 300 Marks.',
    image_url: 'https://images.unsplash.com/photo-1571260899304-425070110ea8?auto=format&fit=crop&q=80&w=600',
    website: 'https://jeemain.nta.nic.in',
  },
  {
    slug: 'jee-advanced',
    name: 'JEE Advanced 2026',
    full_name: 'Joint Entrance Examination (Advanced)',
    conducting_body: 'Organizing IIT (IIT Roorkee)',
    stream: 'Engineering',
    level: 'National',
    mode: 'Computer Based Test (CBT)',
    exam_date: 'May 24, 2026',
    reg_deadline: 'May 07, 2026',
    eligibility: 'Top 2,50,000 qualifiers of JEE Main.',
    duration: 'Paper 1 (3h) & Paper 2 (3h)',
    accepting_colleges_count: 'All 23 IITs, IISc, IIPE & IISERs',
    syllabus: 'Advanced analytical Physics, Chemistry, and Mathematics.',
    exam_pattern: 'Two compulsory papers with negative marking.',
    image_url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&q=80&w=600',
    website: 'https://jeeadv.ac.in',
  },
  {
    slug: 'neet-ug',
    name: 'NEET UG 2026',
    full_name: 'National Eligibility cum Entrance Test (UG)',
    conducting_body: 'National Testing Agency (NTA)',
    stream: 'Medical',
    level: 'National',
    mode: 'Pen and Paper (OMR)',
    exam_date: 'May 03, 2026',
    reg_deadline: 'Mar 09, 2026',
    eligibility: '10+2 with Physics, Chemistry & Biology (Min 50%).',
    duration: '3 Hours 20 Minutes',
    accepting_colleges_count: 'All AIIMS, JIPMER, Govt & Private Medical Colleges',
    syllabus: 'Physics, Chemistry & Biology (Botany + Zoology). 720 Marks.',
    exam_pattern: '180 MCQs (+4 / -1 marking).',
    image_url: 'https://images.unsplash.com/photo-1530497610245-94d3c16cda28?auto=format&fit=crop&q=80&w=600',
    website: 'https://neet.nta.nic.in',
  },
  {
    slug: 'cat',
    name: 'CAT 2026',
    full_name: 'Common Admission Test',
    conducting_body: 'Indian Institutes of Management (IIMs)',
    stream: 'Management',
    level: 'National',
    mode: 'Computer Based Test (CBT)',
    exam_date: 'Nov 29, 2026',
    reg_deadline: 'Sep 20, 2026',
    eligibility: 'Bachelor degree with min 50% (45% reserved).',
    duration: '2 Hours (120 Minutes)',
    accepting_colleges_count: 'All 21 IIMs, FMS, SPJIMR, MDI & 500+ B-Schools',
    syllabus: 'VARC, DILR, Quantitative Aptitude.',
    exam_pattern: '66 Questions across 3 timed 40-min sections.',
    image_url: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&q=80&w=600',
    website: 'https://iimcat.ac.in',
  },
  {
    slug: 'gate',
    name: 'GATE 2026',
    full_name: 'Graduate Aptitude Test in Engineering',
    conducting_body: 'IITs / IISc Bangalore',
    stream: 'Engineering',
    level: 'National',
    mode: 'Computer Based Test (CBT)',
    exam_date: 'Feb 07 - 15, 2026',
    reg_deadline: 'Oct 05, 2025',
    eligibility: 'Graduation in Engineering, Tech, Science or Commerce.',
    duration: '3 Hours',
    accepting_colleges_count: 'IITs, NITs, IISc & Top PSUs',
    syllabus: 'General Aptitude, Engineering Mathematics & Core Subject.',
    exam_pattern: '65 Questions for 100 Marks.',
    image_url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&q=80&w=600',
    website: 'https://gate.iitk.ac.in',
  },
  {
    slug: 'clat',
    name: 'CLAT 2026',
    full_name: 'Common Law Admission Test',
    conducting_body: 'Consortium of NLUs',
    stream: 'Law',
    level: 'National',
    mode: 'Offline OMR',
    exam_date: 'Dec 06, 2025',
    reg_deadline: 'Oct 15, 2025',
    eligibility: '10+2 with 45% (UG) / LLB with 50% (PG).',
    duration: '2 Hours',
    accepting_colleges_count: '24 National Law Universities (NLUs)',
    syllabus: 'English, Current Affairs, Legal & Logical Reasoning, Quant.',
    exam_pattern: '120 Comprehension MCQs (+1 / -0.25).',
    image_url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&q=80&w=600',
    website: 'https://consortiumofnlus.ac.in',
  },
  {
    slug: 'nift',
    name: 'NIFT 2026',
    full_name: 'National Institute of Fashion Technology Entrance',
    conducting_body: 'NTA / NIFT',
    stream: 'Design',
    level: 'National',
    mode: 'CBT + Situation Test',
    exam_date: 'Feb 05, 2026',
    reg_deadline: 'Jan 10, 2026',
    eligibility: '10+2 from recognized board.',
    duration: '3 Hours (CAT + GAT)',
    accepting_colleges_count: 'All 18 NIFT Campuses across India',
    syllabus: 'Creative Ability Test (CAT) & General Ability Test (GAT).',
    exam_pattern: 'Sketching/Design + Quantitative & Communication Ability.',
    image_url: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&q=80&w=600',
    website: 'https://nift.ac.in',
  },
];

function normalizeExternalKey(c, fallbackIdx) {
  if (c.external_key) return String(c.external_key);
  if (c.external_id) return `legacy-${c.external_id}`;
  return `row-${fallbackIdx}-${String(c.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}`;
}

async function seedDatabase() {
  if (!process.env.DATABASE_URL) {
    console.error('❌ Missing DATABASE_URL environment variable.');
    process.exit(1);
  }

  await ensureSchema();
  const db = getPool();

  console.log('1. Seeding default exams...');
  for (const ex of DEFAULT_EXAMS) {
    await db.query(
      `INSERT INTO exams (slug, name, full_name, conducting_body, stream, level, mode, exam_date, reg_deadline, eligibility, duration, accepting_colleges_count, syllabus, exam_pattern, image_url, website)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         exam_date = EXCLUDED.exam_date,
         image_url = EXCLUDED.image_url`,
      [
        ex.slug, ex.name, ex.full_name, ex.conducting_body, ex.stream, ex.level,
        ex.mode, ex.exam_date, ex.reg_deadline, ex.eligibility, ex.duration,
        ex.accepting_colleges_count, ex.syllabus, ex.exam_pattern, ex.image_url, ex.website,
      ]
    );
  }

  const seedArchivePath = path.resolve('db/seed-data.json.gz');
  if (fs.existsSync(seedArchivePath)) {
    console.log('2. Reading db/seed-data.json.gz...');
    const unzipped = zlib.gunzipSync(fs.readFileSync(seedArchivePath)).toString('utf8');
    const seed = JSON.parse(unzipped);
    const colleges = seed.colleges || [];
    console.log(`Found ${colleges.length} colleges to seed in batches...`);

    const BATCH_SIZE = 400;
    const seenKeys = new Set();

    for (let i = 0; i < colleges.length; i += BATCH_SIZE) {
      const batch = colleges.slice(i, i + BATCH_SIZE);
      const values = [];
      const placeholders = [];
      let p = 1;

      for (let j = 0; j < batch.length; j++) {
        const c = batch[j];
        let extKey = normalizeExternalKey(c, i + j);
        while (seenKeys.has(extKey)) {
          extKey = `${extKey}-${i + j}`;
        }
        seenKeys.add(extKey);

        placeholders.push(
          `($${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++}::jsonb,$${p++},$${p++}::jsonb,$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++},$${p++})`
        );
        values.push(
          extKey,
          String(c.name || 'Unnamed College'),
          String(c.short_name || ''),
          String(c.city || c.location || ''),
          String(c.location || c.city || ''),
          String(c.state || ''),
          String(c.country || 'India'),
          String(c.address || ''),
          String(c.phone || ''),
          String(c.email || ''),
          String(c.website || ''),
          Number(c.rating) || 4.5,
          Number(c.reviews_count) || 0,
          String(c.type || 'Private'),
          String(c.ownership || ''),
          String(c.about || ''),
          Number(c.ranking) || 100,
          String(c.fees || ''),
          String(c.exams_accepted || ''),
          String(c.highest_package || ''),
          String(c.average_package || ''),
          String(c.highlights || ''),
          JSON.stringify(Array.isArray(c.facilities) ? c.facilities : []),
          String(c.top_recruiters || ''),
          JSON.stringify(Array.isArray(c.courses) ? c.courses : []),
          String(c.logo_url || ''),
          String(c.image_url || ''),
          String(c.image_url || ''),
          String(c.map_url || ''),
          String(c.established || ''),
          c.published !== false,
          c.featured === true,
          c.verified === true
        );
      }

      await db.query(
        `INSERT INTO colleges (
          external_key, name, short_name, city, location, state, country, address,
          phone, email, website, rating, reviews_count, type, ownership, about, ranking,
          fees, exams_accepted, highest_package, average_package, highlights, facilities,
          top_recruiters, courses, logo_url, image_url, source_image_url, map_url,
          established, published, featured, verified
        ) VALUES ${placeholders.join(', ')}
        ON CONFLICT (external_key) DO NOTHING`,
        values
      );
      process.stdout.write(`\rSeeded ${Math.min(i + BATCH_SIZE, colleges.length)} / ${colleges.length} colleges...`);
    }
    console.log('\n✓ Colleges seeded successfully.');
  }

  // Seed admin users + leads + reviews if seed-users-reviews.json exists
  const usersSeedPath = path.resolve('db/seed-users-reviews.json');
  if (fs.existsSync(usersSeedPath)) {
    const meta = JSON.parse(fs.readFileSync(usersSeedPath, 'utf8'));
    const defaultPass = process.env.ADMIN_PASSWORD || 'CompassAdmin@2026';
    const staffRoles = new Set(['SUPERADMIN', 'ADMIN', 'OPERATOR', 'VIEWER']);

    for (const u of meta.users || []) {
      const upperRole = String(u.role || '').toUpperCase();
      if (staffRoles.has(upperRole)) {
        const useEnvPass = u.email === (process.env.ADMIN_EMAIL || 'admin@thecollegecompass.com') && process.env.ADMIN_PASSWORD;
        const hash = useEnvPass
          ? await bcrypt.hash(defaultPass, 10)
          : (u.password?.startsWith('$2') ? u.password : await bcrypt.hash(defaultPass, 10));
        await db.query(
          useEnvPass
            ? `INSERT INTO admin_users (email, password_hash, name, role)
               VALUES ($1, $2, $3, $4)
               ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`
            : `INSERT INTO admin_users (email, password_hash, name, role)
               VALUES ($1, $2, $3, $4)
               ON CONFLICT (email) DO NOTHING`,
          [u.email, hash, u.name || upperRole, upperRole]
        );
      } else {
        await db.query(
          `INSERT INTO leads (name, phone, email, course, source_page, status, notes)
           VALUES ($1, $2, $3, $4, 'Legacy Import', $5, $6)`,
          [
            u.name || 'Student Lead',
            u.phone || '',
            u.email || '',
            u.courseInterest || '',
            ['New', 'Contacted', 'Interested', 'Closed'].includes(u.leadStatus) ? u.leadStatus : 'New',
            u.adminNotes || '',
          ]
        );
      }
    }

    // Seed sample pending review if reviews table is currently empty
    const revCnt = await db.query('SELECT COUNT(*)::int AS cnt FROM reviews');
    if (revCnt.rows[0].cnt === 0) {
      for (const rev of meta.reviews || []) {
        await db.query(
          `INSERT INTO reviews (college_id, author_name, rating, content, status, review_type)
           SELECT c.id, $2, $3, $4, $5, 'REVIEW'
           FROM colleges c WHERE c.id = $1`,
          [rev.collegeId || 1, rev.authorName || 'Student', Number(rev.rating) || 4.8, rev.content || '', rev.status || 'PENDING']
        );
      }
    }
  }

  const counts = await refreshSiteStatsSnapshot();
  console.log('✓ Database ready! Live stats:', counts);
  await db.end();
}

seedDatabase().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
