using UnityEngine;

namespace VRInterview.UI {
    public class LiveCaptions : MonoBehaviour {
        public void SetCaption(string text) {
            Debug.Log($"[LiveCaptions] {text}");
        }
    }
}
