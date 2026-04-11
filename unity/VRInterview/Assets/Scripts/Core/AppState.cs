using UnityEngine;

namespace VRInterview.Core {
    public enum InterviewPhase {
        Opening,
        Gathering,
        Technical,
        CandidateQuestions,
        Closing
    }

    public static class AppState {
        public static bool IsConnected = false;
        public static InterviewPhase CurrentPhase = InterviewPhase.Opening;
        public static string CurrentSessionId = string.Empty;
    }
}
