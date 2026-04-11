const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    name: String,
    description: String,
    techStack: [String],
  },
  { _id: false }
);

const candidateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: String,
    phone: String,
    resumePath: String,
    githubUsername: String,
    parsedProfile: {
      totalExperienceYears: Number,
      currentRole: String,
      skills: [String],
      projects: [projectSchema],
      education: [mongoose.Schema.Types.Mixed],
      workHistory: [mongoose.Schema.Types.Mixed],
      strengths: [String],
      potentialWeaknesses: [String],
    },
    scheduledInterviews: [{ type: mongoose.Schema.Types.ObjectId, ref: 'InterviewSession' }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Candidate', candidateSchema);
