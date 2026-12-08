import { api } from "./client";

export function attemptOf(started) {
  if (started && typeof started === "object" && started.attempt) {
    return started.attempt;
  }

  return started;
}

export async function settleAttempt(started, amountIrr) {
  const attempt = attemptOf(started);

  if (attempt?.redirect_url) {
    window.location.assign(attempt.redirect_url);
    return false;
  }

  await api("/api/v1/payments/test/callback", {
    method: "POST",
    body: {
      attempt_id: attempt.id,
      amount_irr: amountIrr,
      gateway_reference: `test-${attempt.id}-${Date.now()}`,
    },
  });

  return true;
}
