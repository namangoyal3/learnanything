import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

// Regression: an anonymous click on "Start 3-day free trial" used to be a dead
// end — the route answered 401 (GA4: trial_start_attempt + trial_start_blocked
// "not_authenticated") and nothing ever started the trial after signup. The 401
// must now leave a short-lived intent cookie so TrialAutoStart can finish the job.

const authMock = vi.fn(async () => null as string | null);
const findUniqueMock = vi.fn();
const updateMock = vi.fn();
const trialStartAttemptMock = vi.fn();
const trialStartBlockedMock = vi.fn();
const trialStartSuccessMock = vi.fn();

vi.mock("@/lib/auth", () => ({ getCurrentUserId: () => authMock() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: findUniqueMock, update: updateMock } },
}));
vi.mock("@/lib/ga4-server", () => ({
  serverEvents: {
    trialStartAttempt: trialStartAttemptMock,
    trialStartBlocked: trialStartBlockedMock,
    trialStartSuccess: trialStartSuccessMock,
  },
}));
vi.mock("@/lib/acquisition", () => ({ recordAcquisitionEvent: vi.fn() }));

function makeReq() {
  return { nextUrl: new URL("https://learnanything.pro/api/billing/start-trial"), headers: new Headers() } as unknown as import("next/server").NextRequest;
}

describe("POST /api/billing/start-trial", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    authMock.mockResolvedValue(null);
  });
  afterEach(() => vi.clearAllMocks());

  it("returns 401 for a signed-out visitor and records the trial intent", async () => {
    const { POST } = await import("./route");
    const res = await POST(makeReq());

    expect(res.status).toBe(401);
    const cookie = res.cookies.get("trial_intent");
    expect(cookie?.value).toBe("1");
    expect(cookie?.path).toBe("/");
    expect(cookie?.maxAge).toBe(1800);
    expect(trialStartAttemptMock).toHaveBeenCalledWith(null);
    expect(trialStartBlockedMock).toHaveBeenCalledWith(null, "not_authenticated");
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("grants the trial to an eligible signed-in user and sets no intent cookie", async () => {
    authMock.mockResolvedValue("user_123");
    findUniqueMock.mockResolvedValue({
      plan: "free",
      trialEndsAt: null,
      proPreviewConsumed: false,
    });
    updateMock.mockResolvedValue({});

    const { POST } = await import("./route");
    const res = await POST(makeReq());

    expect(res.status).toBe(200);
    expect(res.cookies.get("trial_intent")).toBeUndefined();
    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(trialStartSuccessMock).toHaveBeenCalledWith("user_123", 3);
  });

  it("keeps the once-per-account block for a user who already used the trial", async () => {
    authMock.mockResolvedValue("user_456");
    findUniqueMock.mockResolvedValue({
      plan: "free",
      trialEndsAt: null,
      proPreviewConsumed: true,
    });

    const { POST } = await import("./route");
    const res = await POST(makeReq());

    expect(res.status).toBe(403);
    expect(trialStartBlockedMock).toHaveBeenCalledWith("user_456", "trial_already_used");
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("does not grant a second trial while one is active", async () => {
    authMock.mockResolvedValue("user_789");
    findUniqueMock.mockResolvedValue({
      plan: "free",
      trialEndsAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      proPreviewConsumed: true,
    });

    const { POST } = await import("./route");
    const res = await POST(makeReq());

    expect(res.status).toBe(200);
    expect(updateMock).not.toHaveBeenCalled();
  });
});
