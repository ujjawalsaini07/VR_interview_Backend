const mongoose = require('mongoose');

const interviewReportSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true },
    candidateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Candidate' },
    roleId: String,
    candidateName: String,
    roleName: String,
    duration: Number,
    evaluation: mongoose.Schema.Types.Mixed,
    drawings: [String],
    transcript: [mongoose.Schema.Types.Mixed],
    scores: [mongoose.Schema.Types.Mixed],
    pdfPath: String,
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InterviewReport', interviewReportSchema);
