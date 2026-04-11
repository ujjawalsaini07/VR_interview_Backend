using UnityEngine;

namespace VRInterview.Avatar {
    public class AvatarController : MonoBehaviour {
        public void SetListening(bool listening) {
            Debug.Log($"[AvatarController] Listening state: {listening}");
        }
    }
}
