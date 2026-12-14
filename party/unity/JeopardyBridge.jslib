mergeInto(LibraryManager.library, {
  PartyReportScore: function(score) {
    if (typeof window.partyReportScore === 'function') window.partyReportScore(score);
  }
});
