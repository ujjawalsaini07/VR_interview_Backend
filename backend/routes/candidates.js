const express = require('express');
const multer = require('multer');

const Candidate = require('../models/Candidate');
const { parseResume } = require('../services/resumeParser');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.get('/', async (_req, res, next) => {
  try {
    const candidates = await Candidate.find().sort({ createdAt: -1 });
    res.json(candidates);
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const candidate = await Candidate.create(req.body);
    res.status(201).json(candidate);
  } catch (error) {
    next(error);
  }
});

router.post('/:id/resume', upload.single('resume'), async (req, res, next) => {
  try {
    const candidate = await Candidate.findById(req.params.id);
    if (!candidate) {
      return res.status(404).json({ message: 'Candidate not found' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'resume file is required' });
    }

    const parsedProfile = await parseResume(req.file.buffer);
    candidate.parsedProfile = parsedProfile;
    await candidate.save();

    return res.json({ candidateId: candidate._id, parsedProfile });
  } catch (error) {
    return next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const candidate = await Candidate.findById(req.params.id);
    if (!candidate) {
      return res.status(404).json({ message: 'Candidate not found' });
    }
    return res.json(candidate);
  } catch (error) {
    return next(error);
  }
});

router.use((error, _req, res, _next) => {
  res.status(500).json({ message: error.message });
});

module.exports = router;
