const { Blob } = require('node:buffer');

class WhisperService {
  constructor() {
    this.serverUrl = process.env.WHISPER_SERVER_URL || 'http://localhost:8080';
    this.fillerPattern = /\b(um+|uh+|ah+|hmm+|er+|like,?\s|you know,?\s|basically,?\s|literally,?\s|right,?\s|so,?\s*(?=\w))\b/gi;
  }

  async transcribe(audioBuffer) {
    const formData = new FormData();
    const wavBuffer = this._rawPCMToWAV(audioBuffer, 16000);
    formData.append('file', new Blob([wavBuffer], { type: 'audio/wav' }), 'audio.wav');
    formData.append('response_format', 'verbose_json');
    formData.append('language', process.env.WHISPER_LANGUAGE || 'en');
    formData.append('temperature', '0');

    const response = await fetch(`${this.serverUrl}/inference`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Whisper error: ${response.status}`);
    }

    const result = await response.json();
    return this._processResult(result);
  }

  _processResult(result) {
    const segments = result.segments || [];
    const avgConfidence = segments.length > 0
      ? segments.reduce((sum, segment) => sum + (segment.avg_logprob || 0), 0) / segments.length
      : -1;

    const normalizedConfidence = Math.exp(avgConfidence);

    let text = result.text || '';
    text = this._removeFillers(text);
    text = text.replace(/\s+/g, ' ').trim();

    return {
      text,
      confidence: normalizedConfidence,
      isLowConfidence: normalizedConfidence < 0.4,
      rawSegments: segments,
      duration: result.duration || 0,
    };
  }

  _removeFillers(text) {
    let cleaned = text.replace(this.fillerPattern, ' ');
    cleaned = cleaned.replace(/\b(\w+)\s+\1\b/gi, '$1');
    return cleaned.replace(/\s+/g, ' ').trim();
  }

  _rawPCMToWAV(pcmBuffer, sampleRate) {
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const dataSize = pcmBuffer.length;
    const headerSize = 44;

    const wav = Buffer.alloc(headerSize + dataSize);
    wav.write('RIFF', 0);
    wav.writeUInt32LE(36 + dataSize, 4);
    wav.write('WAVE', 8);
    wav.write('fmt ', 12);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(numChannels, 22);
    wav.writeUInt32LE(sampleRate, 24);
    wav.writeUInt32LE(byteRate, 28);
    wav.writeUInt16LE(blockAlign, 32);
    wav.writeUInt16LE(bitsPerSample, 34);
    wav.write('data', 36);
    wav.writeUInt32LE(dataSize, 40);
    pcmBuffer.copy(wav, 44);

    return wav;
  }
}

module.exports = new WhisperService();
