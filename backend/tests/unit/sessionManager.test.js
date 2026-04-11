const SessionManager = require('../../services/sessionManager');

jest.mock('../../services/ollamaService', () => ({
  complete: jest.fn(async () => 'summary text'),
}));

function createMockSession() {
  return {
    phase: 'GATHERING',
    phaseStartTime: Date.now() - 60 * 60 * 1000,
    messages: [{ role: 'system', content: 'original system prompt' }],
    scores: [],
  };
}

describe('SessionManager', () => {
  test('never modifies index 0 during compression', async () => {
    const session = createMockSession();
    const originalSystemPrompt = session.messages[0].content;

    for (let i = 0; i < 50; i += 1) {
      session.messages.push({ role: 'user', content: `message ${i}` });
      session.messages.push({ role: 'assistant', content: `response ${i}` });
    }

    await SessionManager.compressIfNeeded(session);

    expect(session.messages[0].content).toBe(originalSystemPrompt);
  });

  test('phase transition appends not modifies', async () => {
    const session = createMockSession();
    const lengthBefore = session.messages.length;

    await SessionManager.transitionPhase(session, 'TECHNICAL', null);

    expect(session.messages.length).toBe(lengthBefore + 1);
    expect(session.messages[session.messages.length - 1].role).toBe('system');
  });
});
