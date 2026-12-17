import { describe, expect, it } from "vitest";
import { endpointForWorkspace, mapWorkspaceRows } from "../api/workspaceData.js";

describe("administration workspace data", () => {
  it("uses the protected user and audit endpoints for admins only", () => {
    expect(endpointForWorkspace("admin", "users")).toBe("/users?limit=100");
    expect(endpointForWorkspace("admin", "audit")).toBe("/audit?limit=100");
    expect(endpointForWorkspace("finance", "users")).toBeNull();
    expect(endpointForWorkspace("finance", "audit")).toBeNull();
  });

  it("maps user and audit records into the administration table columns", () => {
    expect(mapWorkspaceRows([{
      _id: "user-1",
      name: "Test User",
      email: "test@example.test",
      role: "admin",
      facility: { name: "Central Hub" },
      status: "active",
    }], "users", "admin")).toEqual([{
      id: "user-1",
      name: "Test User",
      location: "test@example.test",
      category: "Admin",
      volume: "Central Hub",
      status: "Active",
    }]);

    expect(mapWorkspaceRows([{
      _id: "audit-1",
      actorName: "Test User",
      action: "user.create",
      entity: "user",
      entityId: "user-1",
      at: "2026-12-17T10:00:00.000Z",
      role: "admin",
    }], "audit", "admin")[0]).toMatchObject({
      id: "audit-1",
      name: "Test User",
      location: "User.Create",
      category: "user · user-1",
      status: "Admin",
    });
  });
});
