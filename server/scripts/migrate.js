// Copy the family tree data from one MongoDB to another (e.g. local Compass -> Atlas).
// Keeps the same _id values, so all parent/child links stay intact.
//
//   SOURCE_URI=mongodb://127.0.0.1:27017/familytree \
//   TARGET_URI="mongodb+srv://user:pass@cluster.mongodb.net/familytree" \
//   node scripts/migrate.js            # dry run: only shows counts
//   node scripts/migrate.js --write    # actually copies
//
// Refuses to write if the target already has data (use --replace to overwrite).
import mongoose from 'mongoose';

const { SOURCE_URI, TARGET_URI } = process.env;
const write = process.argv.includes('--write');
const replace = process.argv.includes('--replace');
const COLLECTIONS = ['trees', 'people'];

if (!SOURCE_URI || !TARGET_URI) {
  console.error('Set SOURCE_URI and TARGET_URI');
  process.exit(1);
}

const hide = (uri) => uri.replace(/\/\/([^:]+):[^@]+@/, '//$1:****@');
const src = await mongoose.createConnection(SOURCE_URI).asPromise();
const dst = await mongoose.createConnection(TARGET_URI).asPromise();
console.log(`Source: ${hide(SOURCE_URI)} (db ${src.name})`);
console.log(`Target: ${hide(TARGET_URI)} (db ${dst.name})`);

for (const name of COLLECTIONS) {
  const docs = await src.db.collection(name).find().toArray();
  const existing = await dst.db.collection(name).countDocuments();
  console.log(`${name}: ${docs.length} in source, ${existing} in target`);
  if (!write) continue;
  if (existing && !replace) {
    console.error(`  target "${name}" is not empty — stopping (use --replace to overwrite)`);
    process.exit(1);
  }
  if (existing) await dst.db.collection(name).deleteMany({});
  if (docs.length) await dst.db.collection(name).insertMany(docs);
  const after = await dst.db.collection(name).countDocuments();
  console.log(`  copied -> ${after} in target`);
}

if (!write) console.log('Dry run only. Add --write to copy.');
await src.close();
await dst.close();
