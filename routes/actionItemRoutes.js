import express from 'express';
import { requireAccount } from '../middleware/auth.js';
import * as actionItems from '../controllers/actionItemController.js';

const router = express.Router();
router.use(requireAccount);

router.get('/', actionItems.list);
router.post('/', actionItems.create);
router.post('/import', actionItems.restore);
router.patch('/:id', actionItems.update);
router.post('/:id/progress', actionItems.progress);
router.delete('/:id', actionItems.remove);

export default router;
