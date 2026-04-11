const express = require('express');
const path = require('node:path');

const InterviewReport = require('../models/InterviewReport');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const reports = await InterviewReport.find().sort({ generatedAt: -1 }).limit(100);
    res.json(reports);
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const report = await InterviewReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }
    return res.json(report);
  } catch (error) {
    return next(error);
  }
});

router.get('/:id/pdf', async (req, res, next) => {
  try {
    const report = await InterviewReport.findById(req.params.id);
    if (!report || !report.pdfPath) {
      return res.status(404).json({ message: 'PDF not available' });
    }

    return res.sendFile(path.resolve(report.pdfPath));
  } catch (error) {
    return next(error);
  }
});

router.use((error, _req, res, _next) => {
  res.status(500).json({ message: error.message });
});

module.exports = router;
