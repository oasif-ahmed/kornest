import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./socketEmitter", () => ({
  emitToOrgRoom: vi.fn(),
}));

import { emitToOrgRoom } from "./socketEmitter";
import { broadcastTaskUpdated, broadcastSprintUpdated } from "./taskBroadcast";

describe("taskBroadcast", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("emits task-updated to org room", () => {
    broadcastTaskUpdated("org123");
    expect(emitToOrgRoom).toHaveBeenCalledWith(
      "org123",
      "task-updated",
      expect.objectContaining({ at: expect.any(Number) })
    );
  });

  it("emits sprint-updated to org room", () => {
    broadcastSprintUpdated("org456");
    expect(emitToOrgRoom).toHaveBeenCalledWith(
      "org456",
      "sprint-updated",
      expect.objectContaining({ at: expect.any(Number) })
    );
  });

  it("skips emit when organizationId missing", () => {
    broadcastTaskUpdated(null);
    broadcastTaskUpdated(undefined);
    broadcastTaskUpdated("   ");
    expect(emitToOrgRoom).not.toHaveBeenCalled();
  });
});
