import express from 'express';
import { requireAccount } from '../middleware/auth.js';
import { noStore } from '../middleware/security.js';
import * as pages from '../controllers/pageController.js';
import { showRegister, showSignIn } from '../controllers/accountController.js';

const router = express.Router();
router.use(noStore);

router.get('/', pages.home);
router.get('/how-it-works', pages.howItWorks);
router.get('/resources', pages.resources);
router.get('/privacy', pages.privacy);
router.get('/register', showRegister);
router.get('/sign-in', showSignIn);

const appPages = [
  ['/vault', 'vault', 'Your Protected Financial Information'],
  ['/assessment', 'assessment', 'Quick Assessment'],
  ['/assessment/results', 'quick-results', 'Your Quick Assessment Results'],
  ['/profile', 'profile', 'Your Financial Profile'],
  ['/plan', 'plan', 'Your Financial Assessment'],
  ['/dashboard', 'dashboard', 'Your Active Plan'],
  ['/actions', 'actions', 'Your Action Items'],
  ['/backup', 'backup', 'Backup and Restore'],
  ['/settings', 'settings', 'Settings']
];

for (const [route, view, title] of appPages) {
  router.get(route, requireAccount, pages.appPage(view, title));
}

export default router;
