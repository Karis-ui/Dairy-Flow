import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { apiRequest } from "../../api/client.js";
import { useAuth } from "../../context/AuthContext.jsx";
import AccessManagementPage, { parseInviteCsv } from "./AccessManagementPage.jsx";
import { workspaceRoleForUser } from "../../data/navigation.js";

vi.mock("../../api/client.js", () => ({ apiRequest: vi.fn() }));
vi.mock("../../context/AuthContext.jsx", () => ({ useAuth: vi.fn() }));

const activeUsers = [
  { _id: "admin-1", name: "Amina Admin", email: "admin@example.com", role: "admin", status: "active" },
  { _id: "staff-1", name: "Jane Staff", email: "jane@example.com", role: "collection_clerk", status: "active" },
];
let usersForTest = [];

function renderAccessManagement(role = "admin") {
  return render(
    <MemoryRouter initialEntries={[`/workspace/${role}/users`]}>
      <Routes>
        <Route path="/workspace/:role/users" element={<AccessManagementPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  usersForTest = activeUsers.map((user) => ({ ...user }));
  useAuth.mockReturnValue({ user: { id: "admin-1", role: "admin" } });
  apiRequest.mockImplementation((path, options = {}) => {
    if (path === "/users?limit=100") return Promise.resolve(usersForTest);
    if (path === "/users/registrations" || path === "/auth/registration-options") return Promise.resolve([]);
    if (options.method === "PATCH") return Promise.resolve({ status: options.body.status });
    return Promise.resolve([]);
  });
});

afterEach(cleanup);

describe("parseInviteCsv", () => {
  it("parses quoted names and Windows line endings", () => {
    expect(parseInviteCsv('name,email,phone\r\n"Jane, Wairimu",jane@example.com,0712345678')).toEqual([
      { name: "Jane, Wairimu", email: "jane@example.com", phone: "0712345678" },
    ]);
  });

  it("rejects CSV without the required columns", () => {
    expect(() => parseInviteCsv("name,email\nJane,jane@example.com")).toThrow("CSV headers must include name, email, and phone.");
  });

  it("rejects an unclosed quoted field", () => {
    expect(() => parseInviteCsv('name,email,phone\n"Jane,jane@example.com,0712345678')).toThrow("unclosed quoted field");
  });

  it("routes facility managers to their restricted workspace", () => {
    expect(workspaceRoleForUser("facility_manager")).toBe("facilityManager");
  });
});

describe("user account controls", () => {
  it("requires confirmation before disabling a user and then patches their status", async () => {
    renderAccessManagement();
    await screen.findByText("Jane Staff");

    fireEvent.click(screen.getByRole("button", { name: "Disable Jane Staff" }));
    expect(apiRequest).not.toHaveBeenCalledWith("/users/staff-1", expect.anything());

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => {
      expect(apiRequest).toHaveBeenCalledWith("/users/staff-1", {
        method: "PATCH",
        body: { status: "disabled" },
      });
    });
    expect(await screen.findByText("Jane Staff’s account is disabled.")).toBeTruthy();
  });

  it("does not offer a disable action for the signed-in admin", async () => {
    renderAccessManagement();
    await screen.findByText("Amina Admin");

    expect(screen.queryByRole("button", { name: "Disable Amina Admin" })).toBeNull();
    expect(screen.getByText("You")).toBeTruthy();
  });

  it("allows an admin to re-enable a disabled account", async () => {
    usersForTest[1].status = "disabled";
    renderAccessManagement();
    await screen.findByText("Jane Staff");

    fireEvent.click(screen.getByRole("button", { name: "Enable Jane Staff" }));
    await waitFor(() => {
      expect(apiRequest).toHaveBeenCalledWith("/users/staff-1", {
        method: "PATCH",
        body: { status: "active" },
      });
    });
    expect(await screen.findByText("Jane Staff’s account is active.")).toBeTruthy();
  });
});
