class TTSService {
  constructor() {
    this.provider = process.env.TTS_PROVIDER || 'coqui';
    this.sentenceSplitter = /(?<=[.!?])\s+(?=[A-Z])/;
  }

  async *synthesizeStream(textStream, socket) {
    let buffer = '';

    for await (const token of textStream) {
      buffer += token;
      const sentences = buffer.split(this.sentenceSplitter);

      if (sentences.length > 1) {
        buffer = sentences.pop() || '';

        for (const sentence of sentences) {
          if (!sentence.trim()) {
            continue;
          }

          const audioChunk = await this._synthesize(sentence.trim());
          socket.emit('audio_chunk', audioChunk);
          yield audioChunk;
        }
      }
    }

    if (buffer.trim()) {
      const audioChunk = await this._synthesize(buffer.trim());
      socket.emit('audio_chunk', audioChunk);
      yield audioChunk;
    }

    socket.emit('audio_complete');
  }

  async _synthesize(text) {
    if (this.provider === 'elevenlabs') {
      return this._synthesizeElevenLabs(text);
    }

    return this._synthesizeCoqui(text);
  }

  async _synthesizeCoqui(text) {
    const response = await fetch(`${process.env.COQUI_SERVER_URL}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        speaker_id: 'p273',
        language_id: 'en',
        speed: 1.0,
      }),
    });

    if (!response.ok) {
      throw new Error(`Coqui TTS error: ${response.status}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  async _synthesizeElevenLabs(text) {
    const response = await fetch(
      'https://api.elevenlabs.io/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM/stream',
      {
        method: 'POST',
        headers: {
          'xi-api-key': process.env.ELEVENLABS_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          model_id: 'eleven_turbo_v2',
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
          },
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`ElevenLabs error: ${response.status}`);
    }

    const chunks = [];
    for await (const chunk of response.body) {
      chunks.push(chunk);
    }

    return Buffer.concat(chunks);
  }
}

module.exports = new TTSService();
