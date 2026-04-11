const mongoose = require('mongoose');

const roleSchema = new mongoose.Schema(
  {
    roleId: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    company: { type: String, required: true },
    department: String,
    requirements: mongoose.Schema.Types.Mixed,
    interviewConfig: mongoose.Schema.Types.Mixed,
    evaluationCriteria: mongoose.Schema.Types.Mixed,
    companyContext: mongoose.Schema.Types.Mixed,
    questionBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'QuestionBank' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Role', roleSchema);
