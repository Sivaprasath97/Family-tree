// Loads the two example family trees into MongoDB.
// Run: npm run seed   (removes existing trees with the same names first)
import 'dotenv/config';
import mongoose from 'mongoose';
import Tree from './models/Tree.js';
import Person from './models/Person.js';

// Note: the Subbaiyagoundar family now lives inside "Paatan family"
// (under Subbaiyagoundar), so it is no longer seeded as its own tree.
const trees = [
  {
    name: 'Velusamy Family',
    root: {
      name: 'Velusamy', spouse: 'Saraswati',
      children: [
        { name: 'Kavitha', spouse: 'Karuppusamy', children: [{ name: 'Arshu' }, { name: 'Sri' }] },
        { name: 'Vignesh', spouse: 'Dharani', children: [{ name: 'Sadhana' }] },
      ],
    },
  },
];

async function insertNode(node, treeId, parentId, order) {
  const doc = await Person.create({
    treeId, parentId, order,
    name: node.name, spouse: node.spouse || '', note: node.note || '',
  });
  for (const [i, child] of (node.children || []).entries()) {
    await insertNode(child, treeId, doc._id, i + 1);
  }
}

await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/familytree');

for (const t of trees) {
  const old = await Tree.find({ name: t.name });
  for (const o of old) {
    await Person.deleteMany({ treeId: o._id });
    await o.deleteOne();
  }
  const tree = await Tree.create({ name: t.name });
  await insertNode(t.root, tree._id, null, 0);
  console.log(`Seeded: ${t.name}`);
}

await mongoose.disconnect();
