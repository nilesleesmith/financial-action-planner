import { ObjectId } from 'mongodb';
import { collection } from '../persistence/database.js';

const categories = ['information', 'essential', 'savings', 'debt', 'planning'];
const statuses = ['active', 'completed', 'deferred'];
const maxItems = 200;
const maxProgressEntries = 100;

export class ActionItemError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function text(value, maxLength, field, required) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new ActionItemError(`${field} is required.`);
    return '';
  }
  if (typeof value !== 'string') throw new ActionItemError(`${field} must be text.`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new ActionItemError(`${field} is required.`);
  if (trimmed.length > maxLength) throw new ActionItemError(`${field} must be ${maxLength} characters or fewer.`);
  return trimmed;
}

function choice(value, allowed, field) {
  if (!allowed.includes(value)) throw new ActionItemError(`${field} is not a recognized value.`);
  return value;
}

function dueDate(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
    throw new ActionItemError('Due date must be a valid date.');
  }
  return value;
}

// Action Items hold planning tasks only; financial amounts stay in the protected browser vault.
function readNewItem(body) {
  return {
    title: text(body.title, 140, 'Title', true),
    category: choice(body.category ?? 'planning', categories, 'Category'),
    status: choice(body.status ?? 'active', statuses, 'Status'),
    dueDate: dueDate(body.dueDate),
    notes: text(body.notes, 1000, 'Notes', false)
  };
}

function readChanges(body) {
  const changes = {};
  if ('title' in body) changes.title = text(body.title, 140, 'Title', true);
  if ('category' in body) changes.category = choice(body.category, categories, 'Category');
  if ('status' in body) changes.status = choice(body.status, statuses, 'Status');
  if ('dueDate' in body) changes.dueDate = dueDate(body.dueDate);
  if ('notes' in body) changes.notes = text(body.notes, 1000, 'Notes', false);
  if (Object.keys(changes).length === 0) throw new ActionItemError('No changes were provided.');
  return changes;
}

function toClient(item) {
  return {
    id: item._id.toString(),
    title: item.title,
    category: item.category,
    status: item.status,
    dueDate: item.dueDate,
    notes: item.notes,
    progress: item.progress,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt
  };
}

function itemFilter(userId, itemId) {
  if (!ObjectId.isValid(itemId)) throw new ActionItemError('Action Item not found.', 404);
  return { _id: new ObjectId(itemId), userId };
}

export async function listItems(userId) {
  const items = await collection('actionItems').find({ userId }).sort({ createdAt: 1 }).toArray();
  return items.map(toClient);
}

export async function createItem(userId, body) {
  const fields = readNewItem(body);
  const actionItems = collection('actionItems');
  if (await actionItems.countDocuments({ userId }) >= maxItems) {
    throw new ActionItemError(`You can keep up to ${maxItems} Action Items.`);
  }
  const now = new Date();
  const item = { ...fields, userId, progress: [], createdAt: now, updatedAt: now };
  const result = await actionItems.insertOne(item);
  return toClient({ ...item, _id: result.insertedId });
}

// Restores Action Items from a backup. Only allowed into an account with no Action Items.
export async function importItems(userId, incoming) {
  if (!Array.isArray(incoming) || incoming.length > maxItems) throw new ActionItemError('The backup Action Items are not valid.');
  const actionItems = collection('actionItems');
  if (await actionItems.countDocuments({ userId }) > 0) {
    throw new ActionItemError('This account already has Action Items. Restore into an empty account.', 409);
  }
  const now = new Date();
  const items = incoming.map((source) => {
    const progress = Array.isArray(source.progress) ? source.progress.slice(-maxProgressEntries) : [];
    return {
      ...readNewItem(source),
      userId,
      progress: progress.map((entry) => ({
        at: Number.isNaN(Date.parse(entry.at)) ? now : new Date(entry.at),
        status: choice(entry.status, statuses, 'Progress status'),
        note: text(entry.note, 500, 'Progress note', false)
      })),
      createdAt: now,
      updatedAt: now
    };
  });
  if (items.length > 0) await actionItems.insertMany(items);
  return items.length;
}

export async function updateItem(userId, itemId, body) {
  const changes = readChanges(body);
  const result = await collection('actionItems').findOneAndUpdate(
    itemFilter(userId, itemId),
    { $set: { ...changes, updatedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!result) throw new ActionItemError('Action Item not found.', 404);
  return toClient(result);
}

export async function recordProgress(userId, itemId, body) {
  const entry = {
    at: new Date(),
    status: choice(body.status, statuses, 'Status'),
    note: text(body.note, 500, 'Progress note', false)
  };
  const result = await collection('actionItems').findOneAndUpdate(
    itemFilter(userId, itemId),
    {
      $set: { status: entry.status, updatedAt: entry.at },
      $push: { progress: { $each: [entry], $slice: -maxProgressEntries } }
    },
    { returnDocument: 'after' }
  );
  if (!result) throw new ActionItemError('Action Item not found.', 404);
  return toClient(result);
}

export async function deleteItem(userId, itemId) {
  const result = await collection('actionItems').deleteOne(itemFilter(userId, itemId));
  if (result.deletedCount === 0) throw new ActionItemError('Action Item not found.', 404);
}
