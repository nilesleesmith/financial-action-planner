import express from 'express';
import { requireAccount } from '../middleware/auth.js';
import * as account from '../controllers/accountController.js';

const router = express.Router();

router.post('/register', account.register);
router.post('/sign-in', account.signIn);
router.post('/sign-out', account.signOut);
router.post('/delete', requireAccount, account.remove);

export default router;
