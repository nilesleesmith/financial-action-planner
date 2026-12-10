import {
  listItems, createItem, importItems, updateItem, recordProgress, deleteItem
} from '../services/actionItemService.js';

export async function list(req, res) {
  res.json({ items: await listItems(req.user._id) });
}

export async function create(req, res) {
  res.status(201).json({ item: await createItem(req.user._id, req.body) });
}

export async function restore(req, res) {
  res.status(201).json({ imported: await importItems(req.user._id, req.body.items) });
}

export async function update(req, res) {
  res.json({ item: await updateItem(req.user._id, req.params.id, req.body) });
}

export async function progress(req, res) {
  res.json({ item: await recordProgress(req.user._id, req.params.id, req.body) });
}

export async function remove(req, res) {
  await deleteItem(req.user._id, req.params.id);
  res.status(204).end();
}
