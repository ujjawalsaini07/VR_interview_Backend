const mongoose = require('mongoose');

const questionBankSchema = new mongoose.Schema(
  {
    roleId: { type: String, required: true },
    questions: { type: mongoose.Schema.Types.Mixed, required: true },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('QuestionBank', questionBankSchema);
