import { Router } from 'express';
import Person from '../models/Person.js';

const router = Router();
const FIELDS = ['name', 'spouse', 'gender', 'note', 'order'];

const pick = (body) =>
  Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

// Add a child under an existing node
router.post('/', async (req, res) => {
  const { parentId } = req.body;
  const parent = await Person.findById(parentId);
  if (!parent) return res.status(404).json({ message: 'Parent node not found' });
  if (!req.body.name?.trim()) return res.status(400).json({ message: 'Name is required' });

  const siblings = await Person.countDocuments({ parentId });
  const person = await Person.create({
    order: siblings + 1,
    ...pick(req.body),
    treeId: parent.treeId,
    parentId: parent._id,
  });
  res.status(201).json(person);
});

// Edit a node
router.put('/:id', async (req, res) => {
  const person = await Person.findByIdAndUpdate(req.params.id, pick(req.body), {
    new: true,
    runValidators: true,
  });
  if (!person) return res.status(404).json({ message: 'Person not found' });
  res.json(person);
});

// Delete a node and its whole branch (all descendants)
router.delete('/:id', async (req, res) => {
  const person = await Person.findById(req.params.id);
  if (!person) return res.status(404).json({ message: 'Person not found' });
  if (!person.parentId) {
    return res.status(400).json({ message: 'Cannot delete the root. Delete the whole tree instead.' });
  }

  const toDelete = [person._id];
  let frontier = [person._id];
  while (frontier.length) {
    const kids = await Person.find({ parentId: { $in: frontier } }, '_id');
    frontier = kids.map((k) => k._id);
    toDelete.push(...frontier);
  }
  await Person.deleteMany({ _id: { $in: toDelete } });
  res.json({ deleted: toDelete.length });
});

export default router;
