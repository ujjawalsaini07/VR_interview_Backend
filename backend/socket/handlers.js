const VADEngine = require('../services/vadEngine');
const whisperService = require('../services/whisperService');
const ttsService = require('../services/ttsService');
const SessionManager = require('../services/sessionManager');
const ollamaService = require('../services/ollamaService');
const DrawingAnalyzer = require('../services/drawingAnalyzer');
const logger = require('../utils/logger');

function setupSocketHandlers(io) {
  io.on('connection', (socket) => {
    logger.info(`[WS] Client connected: ${socket.id}`);

    let vad = null;
    let session = null;

    socket.on('session_init', async ({ candidateId, roleId }) => {
      try {
        session = await SessionManager.createSession(socket.id, candidateId, roleId);

        vad = new VADEngine(socket, socket.id);
        await vad.initialize();

        await ollamaService.primeCache(session.messages[0].content);

        socket.emit('session_ready', {
          sessionId: session.sessionId,
          candidateName: session.candidate.name,
        });

        await deliverAvatarSpeech(socket, session.openingLine, session);
      } catch (error) {
        logger.error(`[Session] Init failed: ${error.message}`);
        socket.emit('session_error', { message: 'Failed to initialize session' });
      }
    });

    socket.on('audio_chunk', async (rawBytes) => {
      if (!vad) {
        return;
      }

      try {
        await vad.processChunk(rawBytes);
      } catch (error) {
        logger.error(`[VAD] Chunk processing error: ${error.message}`);
      }
    });

    socket.on('__internal_audio_ready', async ({ audio }) => {
      if (!session) {
        return;
      }

      try {
        const transcript = await whisperService.transcribe(audio);

        if (transcript.isLowConfidence) {
          await deliverAvatarSpeech(
            socket,
            "Sorry, I didn't quite catch that. Could you say that again?",
            session
          );
          socket.emit('vad_event', { type: 'ask_repeat' });
          return;
        }

        if (!transcript.text || transcript.text.length < 3) {
          return;
        }

        socket.emit('transcript', { text: transcript.text });

        session.messages.push({ role: 'user', content: transcript.text });
        await SessionManager.compressIfNeeded(session);

        SessionManager.scoreExchangeAsync(session, transcript.text).catch((error) => {
          logger.info(`[Scoring] Non-fatal failure: ${error.message}`);
        });

        const ollamaStream = await ollamaService.streamResponse(session.messages);

        let fullResponse = '';
        await ttsService.synthesizeStream(
          (async function* streamTokens() {
            for await (const chunk of ollamaStream) {
              const token = chunk.message?.content || '';
              fullResponse += token;
              yield token;
            }
          })(),
          socket
        );

        session.messages.push({ role: 'assistant', content: fullResponse });

        if (detectCodingTask(fullResponse)) {
          socket.emit('activate_notepad', {
            taskDescription: fullResponse,
            timeAllowedSeconds: 300,
          });
        }

        await SessionManager.checkPhaseTransition(session, fullResponse, socket);
        await SessionManager.persist(session);
      } catch (error) {
        logger.error(`[Pipeline] Error: ${error.message}`);
        socket.emit('pipeline_error', { message: 'Processing error, please continue' });
      }
    });

    socket.on('drawing_submit', async ({ imageBase64, pageIndex }) => {
      if (!session) {
        return;
      }

      try {
        const drawingPath = await DrawingAnalyzer.savePNG(imageBase64, socket.id, pageIndex);
        session.drawings.push(drawingPath);

        await DrawingAnalyzer.analyze(imageBase64, session.messages);

        session.messages.push({
          role: 'user',
          content: `[Candidate submitted handwritten work on notepad, page ${pageIndex + 1}]`,
        });

        const ollamaStream = await ollamaService.streamResponseWithImage(session.messages, imageBase64);

        let fullResponse = '';
        await ttsService.synthesizeStream(
          (async function* streamTokens() {
            for await (const chunk of ollamaStream) {
              const token = chunk.message?.content || '';
              fullResponse += token;
              yield token;
            }
          })(),
          socket
        );

        session.messages.push({ role: 'assistant', content: fullResponse });
        await SessionManager.persist(session);
      } catch (error) {
        logger.error(`[Drawing] Analysis failed: ${error.message}`);
      }
    });

    socket.on('force_phase', ({ phase }) => {
      if (!session) {
        return;
      }

      SessionManager.transitionPhase(session, phase, socket);
    });

    socket.on('end_interview', async () => {
      if (!session) {
        return;
      }

      try {
        const closingLine = session.questionBank.closingFromInterviewer?.[0] ||
          'Thank you for your time. We will share next steps soon.';
        await deliverAvatarSpeech(socket, closingLine, session);

        setTimeout(async () => {
          try {
            const report = await SessionManager.generateReport(session);
            socket.emit('report_ready', { reportId: report._id });
          } catch (error) {
            logger.error(`[Report] Generation failed: ${error.message}`);
          }
        }, 2000);
      } finally {
        if (vad) {
          vad.destroy();
        }
        SessionManager.cleanup(session);
      }
    });

    socket.on('disconnect', () => {
      logger.info(`[WS] Disconnected: ${socket.id}`);
      if (vad) {
        vad.destroy();
      }
      if (session) {
        SessionManager.cleanup(session);
      }
    });
  });
}

function detectCodingTask(aiResponse) {
  const codingKeywords = [
    'write a function',
    'implement',
    'code a',
    'write code',
    'on the notepad',
    'go ahead and write',
    'can you code',
  ];

  const response = (aiResponse || '').toLowerCase();
  return codingKeywords.some((keyword) => response.includes(keyword));
}

async function deliverAvatarSpeech(socket, text, session) {
  socket.emit('vad_event', { type: 'response_start' });
  const audioBuffer = await ttsService._synthesize(text);
  socket.emit('audio_chunk', audioBuffer);
  socket.emit('audio_complete');

  if (session) {
    session.messages.push({ role: 'assistant', content: text });
  }
}

module.exports = { setupSocketHandlers };
