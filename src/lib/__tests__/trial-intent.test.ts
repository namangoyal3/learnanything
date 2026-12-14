import { describe, expect, it } from "vitest";
import {
  TRIAL_INTENT_COOKIE,
  TRIAL_INTENT_MAX_AGE_SECONDS,
  hasTrialIntent,
} from "../trial-intent";

describe("trial-intent", () => {
  it("uses a dedicated, non-identity cookie name", () => {
    expect(TRIAL_INTENT_COOKIE).toBe("trial_intent");
    expect(TRIAL_INTENT_MAX_AGE_SECONDS).toBe(1800);
  });

  it("detects the intent flag on its own", () => {
    expect(hasTrialIntent("trial_intent=1")).toBe(true);
  });

  it("detects the intent flag among other cookies", () => {
    expect(hasTrialIntent("token=abc.def.ghi; trial_intent=1; theme=dark")).toBe(true);
    expect(hasTrialIntent(" trial_intent=1 ")).toBe(true);
  });

  it("ignores other values and lookalike names", () => {
    expect(hasTrialIntent("trial_intent=0")).toBe(false);
    expect(hasTrialIntent("trial_intent=")).toBe(false);
    expect(hasTrialIntent("trial_intent_old=1")).toBe(false);
    expect(hasTrialIntent("xtrial_intent=1")).toBe(false);
    expect(hasTrialIntent("token=abc")).toBe(false);
  });

  it("treats a missing or empty cookie header as no intent", () => {
    expect(hasTrialIntent(undefined)).toBe(false);
    expect(hasTrialIntent(null)).toBe(false);
    expect(hasTrialIntent("")).toBe(false);
  });
});
