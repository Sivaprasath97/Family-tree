import mongoose from 'mongoose';

// One document per family tree (e.g. "Subbaiyagoundar Family")
const treeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Tree', treeSchema);
