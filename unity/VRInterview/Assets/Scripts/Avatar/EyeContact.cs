using UnityEngine;

namespace VRInterview.Avatar {
    public class EyeContact : MonoBehaviour {
        [SerializeField] private Transform lookTarget;

        private void Update() {
            if (lookTarget != null) {
                transform.LookAt(lookTarget.position);
            }
        }
    }
}
