export const title = "A Pi turn leaves Working";

const short = (v) => v.announced > 0 && v.arrived > 0 && v.arrived < v.announced;

const givenUp = (v) =>
  short(v) && !v.timer && !v.microtask && v.texts === 2 && v.lists === 2 && v.retries === 1;

export const state = (v) => {
  if (v.status === "steering") return "Steer is waiting on the parked tool";
  if (v.status === "followWorking") return "Working on the follow-up";
  if (v.status === "parked") return "Tools delivered";
  if (v.status === "done") {
    if (v.outcome === "reply") return "Reply";
    if (v.outcome === "error") return "Error";
    if (v.outcome === "aborted") return "Aborted";
    return "Done";
  }
  if (v.status === "working" && v.open && v.announced > 0 && v.arrived >= v.announced && !v.microtask && !v.timer) {
    return "Working, the open step is holding its tool calls";
  }
  if (givenUp(v)) return "Working, and the missing call never comes";
  if (short(v) && !v.timer && !v.microtask) return "Working, stuck short of the announced calls";
  if (short(v) && v.microtask) return "Working, the early flush holds";
  if (v.microtask) return "Working, delivering the tool calls";
  if (short(v) && v.timer) return "Working, waiting out the quiet gap";
  if (v.arrived > 0) return "Working, tool calls parked";
  return "Working";
};

export const group = (v) => {
  if (v.status === "working" && v.open && v.announced > 0 && v.arrived >= v.announced && !v.microtask && !v.timer) {
    return "Stuck";
  }
  if (v.status === "steering" || givenUp(v)) return "Stuck";
  if (v.status === "working" && short(v) && !v.timer && !v.microtask) return "Stuck";
  if (v.status === "done" || v.status === "parked") return "Closed";
  return "Open";
};

export const colors = {
  Open: "blue",
  Closed: "teal",
  Stuck: "orange",
};

const labels = {
  StepStart: "the model step opens",
  Execute: "a tool call parks",
  List: "the step lists its tool calls",
  Retry: "the same tool call is sent again",
  TimerFire: "the quiet gap passes",
  MicrotaskFlush: "the queued flush runs",
  WaitReply: "the run finishes",
  RunFails: "the run fails",
  PiPlain: "the tool result comes back alone",
  PiSteer: "a user message comes back with the tool result",
  PiImage: "a user message with an image comes back",
  FollowReply: "the follow-up answers",
  FollowFails: "the follow-up fails",
  Abort: "Pi aborts",
  Done: "the turn is over",
};

export const step = (action, from, to) => {
  if (action === "Text") return "more of the sentence arrives";
  if (action === "TimerFire" && (to === "Working, stuck short of the announced calls" || to === "Working, and the missing call never comes")) {
    return "the quiet gap passes and the missing call is still required";
  }
  if (action === "TimerFire" && to === "Tools delivered") {
    return "the quiet gap passes and the parked calls are delivered";
  }
  if (action === "MicrotaskFlush" && to === "Working, the early flush holds") {
    return "the queued flush holds for the missing call";
  }
  if (action === "PiSteer" && to === "Steer is waiting on the parked tool") {
    return "steer waits for the tool that this turn has not released";
  }
  return labels[action];
};
