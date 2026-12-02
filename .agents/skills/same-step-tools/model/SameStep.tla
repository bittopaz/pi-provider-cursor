---- MODULE SameStep ----
EXTENDS Integers

\* One Cursor model step in src/cursor-session.ts.
\*
\* StepStart     applyUpdate on step-started. It sets stepOpen and scheduleFlush
\*              clears the timer while the announced set is still short.
\* Execute       customTools execute, then scheduleFlush.
\* TimerFire     the FLUSH_QUIET_MS callback in scheduleFlush.
\* StepComplete  applyUpdate on step-completed. It clears stepOpen and calls flushParks.
\* LateExecute   execute after flushParks has closed the sink.
\*
\* TimerWaitsForStep is the stepOpen guard on the quiet timer. The current code
\* sets it: scheduleFlush returns while the step is open and the announced set
\* is still short, step-started clears the timer, and the timer callback returns
\* before it clears expectedToolCount. A full announced set is delivered by the
\* quiet timer even while the step is open, once text has been quiet for
\* FLUSH_QUIET_MS. That path is outside this model.
\* The broken flag removes the guard, so the quiet timer can deliver a short
\* set while the step is still open.

CONSTANTS TimerWaitsForStep
ASSUME TimerWaitsForStep \in BOOLEAN

VARIABLES
  step,       \* "idle" | "open" | "done"
  parked,     \* calls parked and not yet delivered. At most 2.
  delivered,  \* calls a flush has delivered. At most 2.
  rejected,   \* calls answered with the late error. At most 1.
  timer,      \* the quiet timer is armed
  closed      \* flushParks has closed the sink

vars == <<step, parked, delivered, rejected, timer, closed>>

Init ==
  /\ step = "idle"
  /\ parked = 0
  /\ delivered = 0
  /\ rejected = 0
  /\ timer = FALSE
  /\ closed = FALSE

StepStart ==
  /\ step = "idle"
  /\ ~closed
  /\ step' = "open"
  /\ timer' = IF TimerWaitsForStep THEN FALSE ELSE timer
  /\ UNCHANGED <<parked, delivered, rejected, closed>>

Execute ==
  /\ ~closed
  /\ parked < 2
  /\ parked' = parked + 1
  /\ timer' = IF TimerWaitsForStep /\ step = "open" THEN FALSE ELSE TRUE
  /\ UNCHANGED <<step, delivered, rejected, closed>>

LateExecute ==
  /\ closed
  /\ rejected < 1
  /\ rejected' = rejected + 1
  /\ UNCHANGED <<step, parked, delivered, timer, closed>>

TimerFire ==
  /\ timer
  /\ IF TimerWaitsForStep /\ step = "open"
     THEN /\ timer' = FALSE
          /\ UNCHANGED <<step, parked, delivered, rejected, closed>>
     ELSE /\ parked > 0
          /\ timer' = FALSE
          /\ delivered' = delivered + parked
          /\ parked' = 0
          /\ closed' = TRUE
          /\ UNCHANGED <<step, rejected>>

StepComplete ==
  /\ step = "open"
  /\ step' = "done"
  /\ IF parked > 0
     THEN /\ delivered' = delivered + parked
          /\ parked' = 0
          /\ closed' = TRUE
          /\ timer' = FALSE
     ELSE /\ timer' = FALSE
          /\ UNCHANGED <<parked, delivered, closed>>
  /\ UNCHANGED <<rejected>>

Done ==
  /\ step = "done"
  /\ ~timer
  /\ parked = 0
  /\ UNCHANGED vars

Next ==
  \/ StepStart
  \/ Execute
  \/ LateExecute
  \/ TimerFire
  \/ StepComplete
  \/ Done

Fairness ==
  /\ WF_vars(StepComplete)
  /\ WF_vars(TimerFire)

Spec == Init /\ [][Next]_vars /\ Fairness

\* A call that starts while Cursor's step is open is not delivered and not rejected
\* until step-completed.
KeepsOpenStep ==
  [](step = "open" => delivered = 0 /\ rejected = 0)

\* A call that parked during the open step is delivered once the step completes.
StepDelivers ==
  []((step = "open" /\ parked > 0) => <>(step = "done" /\ delivered > 0))

TypeOK ==
  /\ step \in {"idle", "open", "done"}
  /\ parked \in 0..2
  /\ delivered \in 0..2
  /\ rejected \in 0..1
  /\ timer \in BOOLEAN
  /\ closed \in BOOLEAN
  /\ parked + delivered \in 0..2
  /\ (timer => parked > 0 /\ ~closed)
  /\ (closed => delivered > 0)

====
