const fs = require('node:fs/promises');
const path = require('node:path');
const PDFDocument = require('pdfkit');

const InterviewReport = require('../models/InterviewReport');
const ollamaService = require('./ollamaService');

async function generateReport(session) {
  const durationMinutes = Math.round((Date.now() - session.startTime) / 60000);

  const evaluationPrompt = `
You conducted a ${durationMinutes}-minute interview for ${session.role.title}.
Candidate: ${session.candidate.name}

Full interview transcript:
${session.messages
  .filter((m) => m.role !== 'system')
  .map((m) => `[${m.role.toUpperCase()}]: ${m.content}`)
  .join('\n')}

Individual question scores collected:
${JSON.stringify(session.scores, null, 2)}

Generate a comprehensive evaluation. Return ONLY valid JSON:
{
  "overallScore": 1,
  "scores": {
    "technical": 1,
    "communication": 1,
    "problemSolving": 1,
    "engagement": 1,
    "attitude": 1
  },
  "strengths": ["..."],
  "gaps": ["..."],
  "standoutMoments": ["..."],
  "redFlags": ["..."],
  "hiringRecommendation": "STRONG_HIRE|HIRE|MAYBE|NO_HIRE",
  "recommendationReason": "...",
  "suggestedNextSteps": ["..."],
  "feedbackForCandidate": "...",
  "interviewerNotes": "..."
}`;

  const reportJson = await ollamaService.complete(
    [{ role: 'user', content: evaluationPrompt }],
    { temperature: 0.3, num_ctx: 8192 }
  );

  const evaluation = JSON.parse(reportJson.replace(/```json|```/g, '').trim());

  const weights = session.role.evaluationCriteria || {
    technicalWeight: 0.4,
    communicationWeight: 0.25,
    problemSolvingWeight: 0.25,
    engagementWeight: 0.1,
  };

  evaluation.weightedScore = (
    evaluation.scores.technical * weights.technicalWeight +
    evaluation.scores.communication * weights.communicationWeight +
    evaluation.scores.problemSolving * weights.problemSolvingWeight +
    evaluation.scores.engagement * weights.engagementWeight
  ).toFixed(1);

  const report = await InterviewReport.create({
    sessionId: session.sessionId,
    candidateId: session.candidate._id,
    roleId: session.role.roleId,
    candidateName: session.candidate.name,
    roleName: session.role.title,
    duration: durationMinutes,
    evaluation,
    drawings: session.drawings,
    transcript: session.messages,
    scores: session.scores,
    generatedAt: new Date(),
  });

  const pdfPath = await generatePDFReport(report);
  report.pdfPath = pdfPath;
  await report.save();

  return report;
}

async function generatePDFReport(report) {
  const outputDir = process.env.REPORTS_OUTPUT_DIR || './reports';
  await fs.mkdir(outputDir, { recursive: true });

  const pdfPath = path.join(outputDir, `${report._id}.pdf`);

  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40 });
    const stream = require('node:fs').createWriteStream(pdfPath);

    doc.pipe(stream);
    doc.fontSize(18).text('Interview Evaluation Report');
    doc.moveDown();
    doc.fontSize(12).text(`Candidate: ${report.candidateName}`);
    doc.text(`Role: ${report.roleName}`);
    doc.text(`Overall Score: ${report.evaluation.overallScore}`);
    doc.text(`Recommendation: ${report.evaluation.hiringRecommendation}`);
    doc.moveDown();

    doc.fontSize(14).text('Strengths');
    (report.evaluation.strengths || []).forEach((item) => doc.text(`- ${item}`));

    doc.moveDown();
    doc.fontSize(14).text('Gaps');
    (report.evaluation.gaps || []).forEach((item) => doc.text(`- ${item}`));

    doc.end();

    stream.on('finish', resolve);
    stream.on('error', reject);
  });

  return pdfPath;
}

module.exports = { generateReport, generatePDFReport };
