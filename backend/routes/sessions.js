const express = require('express');

const InterviewSession = require('../models/InterviewSession');
const SessionManager = require('../services/sessionManager');

const router = express.Router();

router.get('/active', async (_req, res, next) => {
  try {
    const sessions = await InterviewSession.find({ status: 'active' }).sort({ startTime: -1 });
    res.json(sessions);
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await InterviewSession.findOneAndUpdate(
      { sessionId: req.params.id },
      { status: 'abandoned', endTime: new Date() },
      { new: true }
    );

    SessionManager.forceCleanup(req.params.id);

    res.json({ status: 'terminated', sessionId: req.params.id });
  } catch (error) {
    next(error);
  }
});

router.use((error, _req, res, _next) => {
  res.status(500).json({ message: error.message });
});

module.exports = router;
