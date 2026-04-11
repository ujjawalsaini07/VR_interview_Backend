using UnityEngine;

namespace VRInterview.Core {
    public class AudioStreamer : MonoBehaviour {
        [Header("Audio Config")]
        public int sampleRate = 16000;
        public int chunkIntervalMs = 30;
        public int recordingBufferSeconds = 60;

        public void StartStreaming() {
            Debug.Log("[AudioStreamer] Start streaming placeholder");
        }

        public void StopStreaming() {
            Debug.Log("[AudioStreamer] Stop streaming placeholder");
        }
    }
}
