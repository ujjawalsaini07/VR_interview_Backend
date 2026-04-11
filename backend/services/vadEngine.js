const { VAD } = require('@ricky0123/vad-node');

class VADEngine {
  constructor(socket, sessionId) {
    this.socket = socket;
    this.sessionId = sessionId;
    this.mergeTimer = null;
    this.speechStartTime = null;
    this.pendingAudio = null;

    this.config = {
      positiveSpeechThreshold: Number.parseFloat(process.env.VAD_POSITIVE_THRESHOLD || '0.8'),
      negativeSpeechThreshold: Number.parseFloat(process.env.VAD_NEGATIVE_THRESHOLD || '0.3'),
      redemptionFrames: Number.parseInt(process.env.VAD_REDEMPTION_FRAMES || '8', 10),
      minSpeechDuration: Number.parseInt(process.env.VAD_MIN_SPEECH_DURATION_MS || '300', 10),
      mergeWindow: Number.parseInt(process.env.VAD_MERGE_WINDOW_MS || '800', 10),
    };
  }

  async initialize() {
    this.vad = await VAD.new({
      positiveSpeechThreshold: this.config.positiveSpeechThreshold,
      negativeSpeechThreshold: this.config.negativeSpeechThreshold,
      redemptionFrames: this.config.redemptionFrames,
      onSpeechStart: () => this._onSpeechStart(),
      onSpeechEnd: (audio) => this._onSpeechEnd(audio),
      onVADMisfire: () => this._onMisfire(),
    });
  }

  _onSpeechStart() {
    this.speechStartTime = Date.now();

    if (this.mergeTimer) {
      clearTimeout(this.mergeTimer);
      this.mergeTimer = null;
    }

    this.socket.emit('vad_event', { type: 'speech_start' });
  }

  _onSpeechEnd(audio) {
    const duration = Date.now() - (this.speechStartTime || Date.now());
    if (duration < this.config.minSpeechDuration) {
      return;
    }

    this.pendingAudio = audio;
    this.socket.emit('vad_event', { type: 'speech_end' });

    this.mergeTimer = setTimeout(() => {
      this._flushAudio(this.pendingAudio);
      this.pendingAudio = null;
      this.mergeTimer = null;
    }, this.config.mergeWindow);
  }

  _onMisfire() {
    this.pendingAudio = null;
  }

  _flushAudio(audio) {
    if (!audio) {
      return;
    }

    this.socket.emit('__internal_audio_ready', {
      sessionId: this.sessionId,
      audio: Buffer.from(audio),
    });
  }

  async processChunk(rawPCMBytes) {
    if (!this.vad) {
      return;
    }

    const float32 = int16BytesToFloat32(rawPCMBytes);
    await this.vad.processAudio(float32);
  }

  destroy() {
    if (this.mergeTimer) {
      clearTimeout(this.mergeTimer);
    }
    this.vad = null;
  }
}

function int16BytesToFloat32(buffer) {
  const int16 = new Int16Array(buffer.buffer, buffer.byteOffset, buffer.length / 2);
  const float32 = new Float32Array(int16.length);

  for (let i = 0; i < int16.length; i += 1) {
    float32[i] = int16[i] / 32768;
  }

  return float32;
}

module.exports = VADEngine;
