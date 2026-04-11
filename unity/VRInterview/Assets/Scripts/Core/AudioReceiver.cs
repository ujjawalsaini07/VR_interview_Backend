using System.Collections.Generic;
using UnityEngine;

namespace VRInterview.Core {
    public class AudioReceiver : MonoBehaviour {
        private readonly Queue<byte[]> audioChunkQueue = new Queue<byte[]>();

        public void EnqueueAudioChunk(byte[] audioBytes) {
            audioChunkQueue.Enqueue(audioBytes);
            Debug.Log($"[AudioReceiver] Enqueued chunk: {audioBytes.Length} bytes");
        }
    }
}
