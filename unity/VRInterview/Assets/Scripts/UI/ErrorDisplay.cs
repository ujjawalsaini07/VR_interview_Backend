using UnityEngine;

namespace VRInterview.UI {
    public class ErrorDisplay : MonoBehaviour {
        public void ShowError(string message) {
            Debug.LogError($"[ErrorDisplay] {message}");
        }
    }
}
