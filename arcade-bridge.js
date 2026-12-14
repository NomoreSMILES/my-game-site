// Include in the HTML page that directly creates the Unity WebGL instance.
(() => {
  const parentOrigin = new URLSearchParams(location.search).get('partyOrigin');
  if (!parentOrigin || parent === window) return;
  // Change this allowlist if your party website runs at another origin.
  const trustedOrigins = new Set([location.origin]);
  if (!trustedOrigins.has(parentOrigin)) return;
  let instance = null, active = false;
  const send = (type, extra = {}) => parent.postMessage({type, ...extra}, parentOrigin);
  window.addEventListener('message', e => {
    if (e.origin !== parentOrigin || e.source !== parent || e.data?.type !== 'party-state') return;
    active = !!e.data.active;
    if (instance) instance.SendMessage('JeopardyBridge', 'SetChallengeState', active ? 1 : 0);
  });
  window.partyReportScore = score => { if (active) send('party-score', {score}); };
  window.partyUnityReady = unityInstance => {
    instance = unityInstance;
    instance.SendMessage('JeopardyBridge', 'SetChallengeMode', 1);
    instance.SendMessage('JeopardyBridge', 'SetChallengeState', active ? 1 : 0);
    send('party-ready');
  };
})();
