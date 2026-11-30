import { Router } from 'express';
import Tree from '../models/Tree.js';
import Person from '../models/Person.js';

const router = Router();

// List all family trees
router.get('/', async (_req, res) => {
  const trees = await Tree.find().sort({ createdAt: 1 });
  res.json(trees);
});

// Create a new family tree, with its root couple
router.post('/', async (req, res) => {
  const { name, description, rootName, rootSpouse } = req.body;
  if (!name?.trim()) return res.status(400).json({ message: 'Tree name is required' });
  if (!rootName?.trim()) return res.status(400).json({ message: 'Root person name is required' });

  const tree = await Tree.create({ name, description });
  await Person.create({ treeId: tree._id, name: rootName, spouse: rootSpouse || '' });
  res.status(201).json(tree);
});

// Get one tree with all its people (flat list; client builds the hierarchy)
router.get('/:id', async (req, res) => {
  const tree = await Tree.findById(req.params.id);
  if (!tree) return res.status(404).json({ message: 'Tree not found' });
  const people = await Person.find({ treeId: tree._id }).sort({ order: 1, createdAt: 1 });
  res.json({ tree, people });
});

// Rename a tree
router.put('/:id', async (req, res) => {
  const { name, description } = req.body;
  const tree = await Tree.findByIdAndUpdate(
    req.params.id,
    { name, description },
    { new: true, runValidators: true }
  );
  if (!tree) return res.status(404).json({ message: 'Tree not found' });
  res.json(tree);
});

// Delete a tree and everyone in it
router.delete('/:id', async (req, res) => {
  await Person.deleteMany({ treeId: req.params.id });
  await Tree.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

export default router;
