using UnityEngine;
using UnityEngine.SceneManagement;

namespace VRInterview.Environment {
    public class OfficeSceneLoader : MonoBehaviour {
        [SerializeField] private string interviewSceneName = "InterviewRoom";

        public void LoadInterviewScene() {
            SceneManager.LoadScene(interviewSceneName);
        }
    }
}
