export const title = "A sentence stays on its tool message";

export const state = (v) => {
  if (v.spilled) return "Tail held for the next reply";
  if (v.phase === "done" && v.parts === 2) return "Tool message has the whole sentence";
  if (v.phase === "done") return "Tool message closed";
  if (v.phase === "quiet" && v.parts === 2) return "Quiet gap, sentence complete";
  if (v.phase === "quiet") return "Quiet gap";
  if (v.phase === "next" && v.closed) return "Next callback, message already closed";
  if (v.phase === "next") return "Next text callback, message still open";
  if (v.phase === "micro") return "Callback returned";
  if (v.parts === 1) return "Sentence started";
  return "Tool calls parked";
};

export const group = (v) => {
  if (v.spilled) return "Split";
  if (v.phase === "done" || v.closed) return "Closed";
  return "Open";
};

export const colors = {
  Open: "blue",
  Closed: "teal",
  Split: "orange",
};

const labels = {
  SyncText: "the first words arrive",
  EndSync: "the callback returns",
  AfterCallback: "the callback has returned",
  NextText: "the rest of the sentence arrives",
  SkipTail: "no further text was waiting",
  QuietFlush: "the quiet gap passes and the message closes",
  CloseAlready: "the message was already closed",
  Done: "the turn is over",
};

export const step = (action, _from, to) => {
  if (action === "AfterCallback" && to.closed) return "the microtask closes the message";
  if (action === "NextText" && to.spilled) return "the rest of the sentence is held for the next reply";
  if (action === "NextText") return "the rest of the sentence joins this message";
  return labels[action];
};
