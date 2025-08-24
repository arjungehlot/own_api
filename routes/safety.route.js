import express from 'express';
import { analyzePrompt, getAllRecords } from '../controllers/safety.controller.js';

const router = express.Router();

// POST /api/analyze - Main endpoint for analyzing user prompts
router.post('/analyze', analyzePrompt);

// GET /api/records - Optional endpoint to retrieve all safety records
router.get('/records', getAllRecords);

export default router;