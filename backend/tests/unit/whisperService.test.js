const WhisperService = require('../../services/whisperService');

describe('WhisperService', () => {
  test('removes filler words', () => {
    const input = 'I um worked at a startup uh for like three years';
    const cleaned = WhisperService._removeFillers(input);
    expect(cleaned).toBe('I worked at a startup for three years');
  });

  test('handles low confidence correctly', () => {
    const result = WhisperService._processResult({
      text: 'some text',
      segments: [{ avg_logprob: -2.5 }],
    });

    expect(result.isLowConfidence).toBe(true);
  });
});
