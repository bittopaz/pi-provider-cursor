export const title = "A tool call stays with the open step";

export const state = (v) => {
  if (v.quietDelivered) return "Quiet timer delivered a short set";
  if (v.rejected > 0 && v.step === "open") return "Open step, call rejected";
  if (v.delivered > 0 && v.step === "open") return "Stall delivered while the step is open";
  if (v.step === "done" && v.delivered > 0) return "Step completed, calls delivered";
  if (v.step === "done") return "Step completed";
  if (v.closed) return "Step closed";
  if (v.step === "open" && v.parked > 0) return "Step open, calls parked";
  if (v.step === "open") return "Step open";
  if (v.timer) return "Quiet timer armed";
  if (v.parked > 0) return "Calls parked";
  return "Idle";
};

export const group = (v) => {
  if (v.quietDelivered) return "Dropped";
  if (v.step === "done" || v.closed) return "Closed";
  return "Open";
};

export const colors = {
  Open: "blue",
  Closed: "teal",
  Dropped: "orange",
};

const labels = {
  StepStart: "step-started",
  Execute: "tool execute",
  LateExecute: "execute after delivery",
  TimerFire: "quiet timer",
  StallFire: "8s stall",
  StepComplete: "step-completed",
  Done: "step finished",
};

export const edge = (name) => labels[name] ?? name;
