import { resourceGroups, resourcesReviewed } from '../data/resources.js';

export function home(req, res) {
  res.render('home', { title: 'Financial Action Planner' });
}

export function howItWorks(req, res) {
  res.render('how-it-works', { title: 'How It Works' });
}

export function resources(req, res) {
  res.render('resources', { title: 'Explore Financial Resources', resourceGroups, resourcesReviewed });
}

export function privacy(req, res) {
  res.render('privacy', { title: 'Privacy and Advice Boundaries' });
}

// Application pages render an empty shell; their scripts decrypt and display data in the browser.
export function appPage(view, title) {
  return (req, res) => res.render(view, { title });
}
