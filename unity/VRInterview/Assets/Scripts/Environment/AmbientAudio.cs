using UnityEngine;

namespace VRInterview.Environment {
    [RequireComponent(typeof(AudioSource))]
    public class AmbientAudio : MonoBehaviour {
        private AudioSource source;

        private void Awake() {
            source = GetComponent<AudioSource>();
        }

        private void Start() {
            source.loop = true;
            source.Play();
        }
    }
}
