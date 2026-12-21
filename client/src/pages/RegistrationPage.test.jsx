import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import RegistrationPage from "./RegistrationPage.jsx";

vi.mock("../api/client.js", () => ({ apiRequest: vi.fn() }));

function renderRegistrationPage() {
  return render(
    <MemoryRouter>
      <RegistrationPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(cleanup);

describe("registration facility selection", () => {
  it("explains when no active facilities match the selected role", async () => {
    apiRequest.mockResolvedValue([]);
    renderRegistrationPage();

    expect(await screen.findByRole("status")).toHaveTextContent(
      "No active facilities are available for this role. Contact an administrator to add or activate one.",
    );
    expect(screen.getByRole("combobox", { name: /Facility/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  });

  it("allows selecting an active facility that matches the role", async () => {
    apiRequest.mockResolvedValue([
      { _id: "point-1", name: "Limuru Collection Point", code: "CP-LIM", type: "collection_point" },
      { _id: "retailer-1", name: "Westlands Market", code: "RT-WGT", type: "retailer" },
    ]);
    renderRegistrationPage();

    await waitFor(() => expect(screen.getByRole("combobox", { name: /Facility/ })).toBeEnabled());
    expect(screen.getByRole("option", { name: "Limuru Collection Point (CP-LIM)" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Westlands Market (RT-WGT)" })).not.toBeInTheDocument();
  });

  it("submits the selected facility ID for a retailer registration", async () => {
    apiRequest.mockImplementation((path) => {
      if (path === "/auth/registration-options") {
        return Promise.resolve([{ _id: "retailer-1", name: "Westlands Market", code: "RT-WGT", type: "retailer" }]);
      }
      return Promise.resolve({ registrationId: "registration-1" });
    });
    renderRegistrationPage();

    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith("/auth/registration-options"));
    fireEvent.change(screen.getByRole("combobox", { name: "I work as" }), { target: { value: "retailer" } });
    await screen.findByRole("option", { name: "Westlands Market (RT-WGT)" });
    const facilitySelect = screen.getByRole("combobox", { name: /Facility/ });
    fireEvent.change(facilitySelect, { target: { value: "retailer-1" } });
    expect(facilitySelect).toHaveValue("retailer-1");
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Jane Retailer" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "jane@example.test" } });
    fireEvent.change(screen.getByLabelText("Mobile phone"), { target: { value: "0700000001" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "RetailerTestPass2026!" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    await screen.findByRole("heading", { name: "Enter your code." });
    expect(screen.getByLabelText("Verification code")).toHaveValue("");
    await waitFor(() => {
      expect(apiRequest).toHaveBeenCalledWith("/auth/register", {
        method: "POST",
        body: {
          name: "Jane Retailer",
          email: "jane@example.test",
          phone: "0700000001",
          password: "RetailerTestPass2026!",
          role: "retailer",
          facility: "retailer-1",
        },
      });
    });
  });
});
