using UnityEngine;

namespace VRInterview.Environment {
    public class LightingController : MonoBehaviour {
        [SerializeField] private Light keyLight;

        public void SetInterviewMode(bool active) {
            if (keyLight != null) {
                keyLight.intensity = active ? 1.2f : 0.8f;
            }
        }
    }
}
