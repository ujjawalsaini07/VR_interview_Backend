using UnityEngine;

namespace VRInterview.Core {
    public class SessionManager : MonoBehaviour {
        [SerializeField] private string serverUrl = "ws://localhost:3001";

        private void Start() {
            Debug.Log($"[SessionManager] Ready. Target server: {serverUrl}");
        }

        public void InitializeSession(string candidateId, string roleId) {
            Debug.Log($"[SessionManager] Init requested for candidate={candidateId}, role={roleId}");
            AppState.CurrentSessionId = System.Guid.NewGuid().ToString();
            AppState.IsConnected = true;
        }

        public void EndSession() {
            Debug.Log("[SessionManager] End interview requested");
            AppState.IsConnected = false;
        }
    }
}
