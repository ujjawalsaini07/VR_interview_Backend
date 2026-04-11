const path = require('node:path');
const fs = require('node:fs/promises');

const ollamaService = require('./ollamaService');

class DrawingAnalyzer {
  async savePNG(base64Image, sessionId, pageIndex) {
    const dir = process.env.REPORTS_DRAWINGS_DIR || './reports/drawings';
    await fs.mkdir(dir, { recursive: true });

    const filename = `${sessionId}_page${pageIndex}_${Date.now()}.png`;
    const filepath = path.join(dir, filename);

    const buffer = Buffer.from(base64Image, 'base64');
    await fs.writeFile(filepath, buffer);

    return filepath;
  }

  async analyze(base64Image, conversationHistory) {
    const describeResponse = await ollamaService.complete(
      [
        ...conversationHistory.slice(-4),
        {
          role: 'user',
          content:
            'Describe exactly what is written or drawn on this notepad. Be specific about code, diagrams, text, formulas, or drawings you see.',
          images: [base64Image],
        },
      ],
      { temperature: 0.1 }
    );

    return {
      description: describeResponse,
      analyzedAt: new Date(),
    };
  }
}

module.exports = new DrawingAnalyzer();
