const ollamaService = require('./ollamaService');

async function generateQuestionBank(roleConfig) {
  const prompt = `
You are creating an interview question bank for: ${roleConfig.title}
Required skills: ${(roleConfig.requirements?.requiredSkills || []).join(', ')}
Experience level: ${roleConfig.interviewConfig?.difficulty || 'mid'}

Generate exactly this JSON structure, no other text:
{
  "opening": ["...one question..."],
  "background": ["...5 questions about experience and projects..."],
  "technical": {
    "conceptual": ["...5 questions testing knowledge..."],
    "problemSolving": ["...3 scenario questions..."],
    "coding": ["...2 coding tasks..."],
    "systemDesign": ["...2 system design questions..."]
  },
  "behavioral": ["...4 STAR-format behavioral questions..."],
  "situational": ["...3 situational questions..."],
  "closingFromInterviewer": ["...one closing statement..."]
}`;

  const response = await ollamaService.complete(
    [{ role: 'user', content: prompt }],
    { temperature: 0.6 }
  );

  const cleaned = response.replace(/```json|```/g, '').trim();
  const bank = JSON.parse(cleaned);

  validateQuestionBank(bank);
  return bank;
}

function validateQuestionBank(bank) {
  const required = ['opening', 'background', 'technical', 'behavioral', 'situational'];
  required.forEach((key) => {
    if (!bank[key]) {
      throw new Error(`Missing question category: ${key}`);
    }
  });

  if (!Array.isArray(bank.opening) || bank.opening.length < 1) {
    throw new Error('Need at least 1 opening question');
  }

  if (!Array.isArray(bank.background) || bank.background.length < 3) {
    throw new Error('Need at least 3 background questions');
  }

  if (!bank.technical?.coding || bank.technical.coding.length < 1) {
    throw new Error('Need at least 1 coding task');
  }
}

module.exports = { generateQuestionBank, validateQuestionBank };
