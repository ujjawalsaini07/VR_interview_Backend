using UnityEngine;

namespace VRInterview.UI {
    public class PhaseIndicator : MonoBehaviour {
        public void SetPhase(string phase) {
            Debug.Log($"[PhaseIndicator] {phase}");
        }
    }
}
