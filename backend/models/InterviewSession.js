const mongoose = require('mongoose');

const interviewSessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true },
    candidateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Candidate' },
    roleId: String,
    phase: { type: String, default: 'OPENING' },
    messages: [{ role: String, content: String }],
    scores: [mongoose.Schema.Types.Mixed],
    drawings: [String],
    startTime: Date,
    endTime: Date,
    lastSavedAt: Date,
    status: {
      type: String,
      enum: ['active', 'completed', 'abandoned'],
      default: 'active',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InterviewSession', interviewSessionSchema);
