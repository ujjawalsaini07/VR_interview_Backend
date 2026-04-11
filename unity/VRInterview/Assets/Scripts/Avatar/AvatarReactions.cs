using UnityEngine;

namespace VRInterview.Avatar {
    public class AvatarReactions : MonoBehaviour {
        public void TriggerReaction(string reaction) {
            Debug.Log($"[AvatarReactions] Reaction: {reaction}");
        }
    }
}
