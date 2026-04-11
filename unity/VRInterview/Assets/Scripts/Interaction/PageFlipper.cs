using UnityEngine;

namespace VRInterview.Interaction {
    public class PageFlipper : MonoBehaviour {
        [SerializeField] private int currentPage = 0;
        [SerializeField] private int totalPages = 4;

        public void NextPage() {
            currentPage = Mathf.Min(currentPage + 1, totalPages - 1);
        }

        public void PreviousPage() {
            currentPage = Mathf.Max(currentPage - 1, 0);
        }
    }
}
