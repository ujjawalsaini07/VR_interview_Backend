class OllamaService {
  constructor() {
    this.baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
    this.model = process.env.OLLAMA_MODEL || 'llama3.1:8b';
    this.visionModel = process.env.OLLAMA_VISION_MODEL || 'llava:13b';
  }

  async primeCache(systemPrompt) {
    await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: 'system', content: systemPrompt }],
        stream: false,
        options: this._defaultOptions(),
      }),
    });
  }

  async streamResponse(messages) {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: true,
        options: this._defaultOptions(),
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama error: ${response.status} ${await response.text()}`);
    }

    return this._parseStream(response.body);
  }

  async streamResponseWithImage(messages, base64Image) {
    const messagesWithImage = [...messages];
    const lastMsg = { ...messagesWithImage[messagesWithImage.length - 1] };
    lastMsg.images = [base64Image];
    messagesWithImage[messagesWithImage.length - 1] = lastMsg;

    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.visionModel,
        messages: messagesWithImage,
        stream: true,
        options: { ...this._defaultOptions(), temperature: 0.5 },
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama vision error: ${response.status} ${await response.text()}`);
    }

    return this._parseStream(response.body);
  }

  async complete(messages, opts = {}) {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: false,
        options: { ...this._defaultOptions(), ...opts },
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama complete error: ${response.status} ${await response.text()}`);
    }

    const data = await response.json();
    return data.message?.content || '';
  }

  async *_parseStream(body) {
    let buffer = '';

    for await (const chunk of body) {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) {
          continue;
        }

        try {
          const json = JSON.parse(line);
          if (json.message?.content) {
            yield json;
          }
          if (json.done) {
            return;
          }
        } catch (_error) {
          // Ignore partial chunks.
        }
      }
    }
  }

  _defaultOptions() {
    return {
      num_ctx: Number.parseInt(process.env.OLLAMA_NUM_CTX || '8192', 10),
      temperature: Number.parseFloat(process.env.OLLAMA_TEMPERATURE || '0.7'),
      top_k: 40,
      top_p: 0.9,
      repeat_penalty: 1.1,
      stop: ['[INST]', '</s>', '<|end|>'],
    };
  }
}

module.exports = new OllamaService();
