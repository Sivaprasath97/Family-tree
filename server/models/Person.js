import mongoose from 'mongoose';

// One document per node in a tree. A node is a person plus an optional spouse
// (e.g. "Mohan ── Tulsi"). Children point to their parent node via parentId.
const personSchema = new mongoose.Schema(
  {
    treeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tree', required: true, index: true },
    parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Person', default: null, index: true },
    name: { type: String, required: true, trim: true },
    spouse: { type: String, default: '', trim: true },
    gender: { type: String, enum: ['male', 'female', 'other', ''], default: '' },
    note: { type: String, default: '', trim: true }, // e.g. "Peri Athai"
    order: { type: Number, default: 0 }, // sibling order (1, 2, 3 ...)
  },
  { timestamps: true }
);

export default mongoose.model('Person', personSchema);
