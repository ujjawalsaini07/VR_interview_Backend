const ollamaService = require('./ollamaService');

async function parseResume(pdfBuffer) {
  // Placeholder text extraction for initialization.
  const text = pdfBuffer.toString('utf-8').slice(0, 5000);

  const prompt = `Extract structured data from this resume. Return ONLY JSON:
{
  "name": "...",
  "totalExperienceYears": 0,
  "currentRole": "...",
  "skills": ["..."],
  "projects": [{"name":"...","description":"...","techStack":["..."]}],
  "education": [{"degree":"...","institution":"...","year": 2020}],
  "workHistory": [{"company":"...","role":"...","duration":"...","highlights":["..."]}],
  "strengths": ["..."],
  "potentialWeaknesses": ["..."]
}

Resume text:
${text}`;

  const response = await ollamaService.complete([{ role: 'user', content: prompt }], {
    temperature: 0.2,
  });

  const cleaned = response.replace(/```json|```/g, '').trim();
  return JSON.parse(cleaned);
}

module.exports = { parseResume };
