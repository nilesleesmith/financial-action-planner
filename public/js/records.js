// Shapes of the records kept in protected storage, with safe defaults for missing fields.

import { loadRecord, saveRecord } from './page.js';

export function emptyProfile() {
  return {
    income: [],
    expenses: [],
    bills: [],
    debts: [],
    needs: [],
    savings: {
      general: { amount: null, certainty: 'unknown' },
      emergency: { amount: null, certainty: 'unknown' },
      committed: { amount: null },
      access: ''
    },
    preferences: { goal: '', repayment: 'compare', barriers: [] },
    completedSections: [],
    updatedAt: null
  };
}

export async function loadProfile() {
  const stored = await loadRecord('profile');
  const profile = { ...emptyProfile(), ...(stored || {}) };
  profile.savings = { ...emptyProfile().savings, ...(profile.savings || {}) };
  profile.preferences = { ...emptyProfile().preferences, ...(profile.preferences || {}) };
  return profile;
}

export async function saveProfile(profile) {
  await saveRecord('profile', { ...profile, updatedAt: new Date().toISOString() });
}

export async function loadQuick() {
  return loadRecord('quick');
}

// The plan record keeps every accepted version. Earlier versions are never rewritten.
export async function loadPlan() {
  const stored = await loadRecord('plan');
  return stored || { versions: [], declined: null };
}

export async function savePlan(plan) {
  await saveRecord('plan', plan);
}

export function activePlan(plan) {
  return plan.versions.length > 0 ? plan.versions[plan.versions.length - 1] : null;
}
