using UnityEngine;
using System.Runtime.InteropServices;

public class JeopardyScoreReporter : MonoBehaviour
{
    public bool challengeMode;
    public bool ChallengeActive { get; private set; }
    public bool CanPlay => !challengeMode || ChallengeActive;
    private int best;

#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] private static extern void PartyReportScore(int score);
#endif

    // Called by the embedding game page. Connect to your existing game start/reset logic.
    public void SetChallengeMode(int enabled) { challengeMode = enabled == 1; }
    public void SetChallengeState(int active) { ChallengeActive = active == 1; }

    public void ReportScore(int currentScore)
    {
        if (!challengeMode || !ChallengeActive) return;
        int next = Mathf.Clamp(currentScore, 0, 1000000);
        if (next <= best) return;
        best = next;
#if UNITY_WEBGL && !UNITY_EDITOR
        PartyReportScore(best);
#endif
    }
}
