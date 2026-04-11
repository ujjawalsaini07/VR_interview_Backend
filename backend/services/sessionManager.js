const { v4: uuid } = require('uuid');

const Candidate = require('../models/Candidate');
const Role = require('../models/Role');
const QuestionBank = require('../models/QuestionBank');
const InterviewSession = require('../models/InterviewSession');
const { buildSystemPrompt } = require('./promptBuilder');
const { generateReport } = require('./reportGenerator');
const ollamaService = require('./ollamaService');

const INTERVIEW_PHASES = {
  OPENING: {
    id: 'OPENING',
    durationMinutes: 3,
    focus: 'Warm introduction, explain interview structure',
    nextPhase: 'GATHERING',
  },
  GATHERING: {
    id: 'GATHERING',
    durationMinutes: 9,
    focus: 'Background, experience, projects, behavioral questions',
    nextPhase: 'TECHNICAL',
  },
  TECHNICAL: {
    id: 'TECHNICAL',
    durationMinutes: 11,
    focus: 'Technical knowledge, coding task, system design',
    nextPhase: 'CANDIDATE_QUESTIONS',
  },
  CANDIDATE_QUESTIONS: {
    id: 'CANDIDATE_QUESTIONS',
    durationMinutes: 4,
    focus: 'Candidate asks questions about the role and company',
    nextPhase: 'CLOSING',
  },
  CLOSING: {
    id: 'CLOSING',
    durationMinutes: 3,
    focus: 'Formal close, next steps',
    nextPhase: null,
  },
};

class SessionManager {
  static activeSessions = new Map();

  static async createSession(socketId, candidateId, roleDbId) {
    const candidate = await Candidate.findById(candidateId);
    const role = await Role.findById(roleDbId);

    if (!candidate) {
      throw new Error('Candidate not found');
    }

    if (!role) {
      throw new Error('Role not found');
    }

    let questionBank = null;
    if (role.questionBankId) {
      questionBank = await QuestionBank.findById(role.questionBankId);
    }

    if (!questionBank) {
      throw new Error('Question bank missing for selected role');
    }

    const profile = {
      name: candidate.name,
      ...(candidate.parsedProfile || {}),
    };
    const systemPrompt = buildSystemPrompt(profile, role.toObject(), questionBank.questions);

    const session = {
      sessionId: uuid(),
      socketId,
      candidate,
      role,
      phase: 'OPENING',
      phaseStartTime: Date.now(),
      startTime: Date.now(),
      messages: [{ role: 'system', content: systemPrompt }],
      questionBank: questionBank.questions,
      openingLine: questionBank.questions.opening[0],
      scores: [],
      drawings: [],
      candidateNotes: [],
      questionsAsked: [],
      compressionCount: 0,
      lastCompressedAt: null,
    };

    this.activeSessions.set(socketId, session);

    await InterviewSession.create({
      sessionId: session.sessionId,
      candidateId: candidate._id,
      roleId: role.roleId,
      phase: session.phase,
      messages: session.messages,
      scores: session.scores,
      drawings: session.drawings,
      startTime: new Date(session.startTime),
      lastSavedAt: new Date(),
      status: 'active',
    });

    return session;
  }

  static async persist(session) {
    await InterviewSession.findOneAndUpdate(
      { sessionId: session.sessionId },
      {
        messages: session.messages,
        scores: session.scores,
        drawings: session.drawings,
        phase: session.phase,
        lastSavedAt: new Date(),
      },
      { new: true }
    );
  }

  static async checkPhaseTransition(session, latestAIResponse, socket) {
    const currentPhase = session.phase;
    const phaseConfig = INTERVIEW_PHASES[currentPhase];

    if (!phaseConfig || !phaseConfig.nextPhase) {
      return;
    }

    const elapsed = (Date.now() - session.phaseStartTime) / 1000 / 60;
    if (elapsed < phaseConfig.durationMinutes * 0.7) {
      return;
    }

    const transitionPhrases = {
      'GATHERING→TECHNICAL': ["now let's talk technical", 'move on to some technical', "let's test your"],
      'TECHNICAL→CANDIDATE_QUESTIONS': [
        "that's all from my side",
        'any questions for me',
        'questions about the role',
      ],
      'CANDIDATE_QUESTIONS→CLOSING': ['great questions', 'no more questions', "let's wrap up"],
    };

    const transitionKey = `${currentPhase}→${phaseConfig.nextPhase}`;
    const phrases = transitionPhrases[transitionKey] || [];
    const responseLC = (latestAIResponse || '').toLowerCase();

    const transitionDetected = phrases.some((phrase) => responseLC.includes(phrase));
    const timeExceeded = elapsed >= phaseConfig.durationMinutes * 1.2;

    if (transitionDetected || timeExceeded) {
      await this.transitionPhase(session, phaseConfig.nextPhase, socket);
    }
  }

  static async transitionPhase(session, newPhase, socket) {
    if (!newPhase || !INTERVIEW_PHASES[newPhase]) {
      return;
    }

    const oldPhase = session.phase;
    session.phase = newPhase;
    session.phaseStartTime = Date.now();

    session.messages.push({
      role: 'system',
      content: `[PHASE TRANSITION: You are now in ${newPhase} phase. ${INTERVIEW_PHASES[newPhase].focus}. Continue naturally.]`,
    });

    if (socket) {
      socket.emit('phase_change', { from: oldPhase, to: newPhase });
    }
  }

  static async compressIfNeeded(session) {
    const maxExchanges = Number.parseInt(
      process.env.SESSION_MAX_EXCHANGES_BEFORE_COMPRESSION || '20',
      10
    );
    const keepRecent = Number.parseInt(process.env.SESSION_KEEP_RECENT_EXCHANGES || '10', 10);

    const exchangeMessages = session.messages.filter((message) => message.role !== 'system');
    if (exchangeMessages.length < maxExchanges * 2) {
      return;
    }

    const systemMessages = session.messages.filter((message) => message.role === 'system');
    const nonSystemMessages = session.messages.filter((message) => message.role !== 'system');

    const toCompress = nonSystemMessages.slice(0, -keepRecent * 2);
    const toKeep = nonSystemMessages.slice(-keepRecent * 2);

    if (toCompress.length === 0) {
      return;
    }

    const summaryText = await ollamaService.complete(
      [
        {
          role: 'user',
          content: `Summarize these interview exchanges concisely in under 100 words. ${JSON.stringify(
            toCompress
          )}`,
        },
      ],
      { temperature: 0.3 }
    );

    session.messages = [
      session.messages[0],
      ...systemMessages.slice(1),
      { role: 'system', content: `[Summary of earlier interview: ${summaryText}]` },
      ...toKeep,
    ];

    session.compressionCount += 1;
    session.lastCompressedAt = Date.now();
  }

  static async scoreExchangeAsync(session, candidateAnswer) {
    try {
      const lastQuestion =
        session.messages.filter((message) => message.role === 'assistant').slice(-2, -1)[0]?.content ||
        'Unknown question';

      const scoreJson = await ollamaService.complete(
        [
          {
            role: 'user',
            content: `Rate this interview answer. Return ONLY valid JSON.
Question: "${lastQuestion}"
Answer: "${candidateAnswer}"
Phase: ${session.phase}
{"score": 1, "dimension": "technical|behavioral|communication", "strength": "...", "gap": "..."}`,
          },
        ],
        { temperature: 0.2 }
      );

      const score = JSON.parse(scoreJson.replace(/```json|```/g, '').trim());
      session.scores.push({
        ...score,
        question: lastQuestion,
        answer: candidateAnswer,
        phase: session.phase,
        timestamp: Date.now(),
      });
    } catch (_error) {
      // Non-fatal scoring path.
    }
  }

  static async generateReport(session) {
    return generateReport(session);
  }

  static cleanup(session) {
    this.activeSessions.delete(session.socketId);

    InterviewSession.findOneAndUpdate(
      { sessionId: session.sessionId },
      {
        endTime: new Date(),
        status: 'completed',
        messages: session.messages,
        scores: session.scores,
        drawings: session.drawings,
        lastSavedAt: new Date(),
      }
    ).catch(() => {});
  }

  static forceCleanup(sessionId) {
    for (const [socketId, session] of this.activeSessions.entries()) {
      if (session.sessionId === sessionId) {
        this.activeSessions.delete(socketId);
        break;
      }
    }
  }
}

module.exports = SessionManager;
module.exports.INTERVIEW_PHASES = INTERVIEW_PHASES;
