import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App.jsx";

function renderAt(path) {
  window.history.replaceState({}, "", path);
  if (path.startsWith("/workspace/")) {
    window.sessionStorage.setItem("dairyflow.previewRole", path.split("/")[2]);
  } else {
    window.sessionStorage.removeItem("dairyflow.previewRole");
  }
  return render(<App />);
}

describe("DairyFlow public and workspace journeys", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    window.sessionStorage.removeItem("dairyflow.previewRole");
    window.localStorage.removeItem("dairyflow.theme");
    window.localStorage.removeItem("dairyflow.locale");
  });

  it("introduces the dairy chain and routes workspace visitors through sign-in", async () => {
    const user = userEvent.setup();
    const { container } = renderAt("/");

    expect(screen.getByRole("heading", { name: /good dairy has a whole story/i })).toBeInTheDocument();
    expect(within(screen.getByRole("navigation", { name: "Main navigation" })).getByRole("link", { name: "Shop dairy" })).toHaveAttribute("href", "/shop");
    const previousPublicRoute = container.querySelector(".public-route-transition");
    await user.click(screen.getByRole("link", { name: /i’m a farmer/i }));
    expect(await screen.findByRole("heading", { name: "Your work starts here." })).toBeInTheDocument();
    expect(container.querySelector(".public-route-transition")).not.toBe(previousPublicRoute);
    await user.click(screen.getByRole("button", { name: "Open sample preview" }));
    expect(await screen.findByRole("heading", { name: "Trace a lot" })).toBeInTheDocument();
  });

  it("redirects direct workspace access to sign-in unless a preview is chosen", async () => {
    window.sessionStorage.removeItem("dairyflow.previewRole");
    window.history.replaceState({}, "", "/workspace/admin/trace");
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Your work starts here." })).toBeInTheDocument();
  });

  it("records a preview collection from the operations overview", async () => {
    const user = userEvent.setup();
    renderAt("/workspace/admin/overview");

    await user.click(screen.getByRole("button", { name: /new collection/i }));
    await user.type(screen.getByLabelText("Farmer name"), "Amina Njeri");
    await user.type(screen.getByLabelText("Collection point"), "Limuru North");
    await user.type(screen.getByLabelText("Volume (litres)"), "125");
    await user.click(screen.getByRole("button", { name: /save collection/i }));

    const table = screen.getByRole("table");
    expect(within(table).getByText("Amina Njeri")).toBeInTheDocument();
    expect(within(table).getByText("125")).toBeInTheDocument();
  });

  it("opens the trace workspace by default and handles an unknown lot code", async () => {
    const user = userEvent.setup();
    renderAt("/workspace/admin");

    expect(await screen.findByRole("heading", { name: "Trace a lot" })).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "Lot or product code" }), "LOT-0001");
    await user.click(screen.getByRole("button", { name: "Search" }));

    expect(screen.getByRole("heading", { name: "Sign in to trace lots" })).toBeInTheDocument();
    expect(screen.getByText(/available after signing in/i)).toBeInTheDocument();
  });

  it("filters products and completes a shopper preview order", async () => {
    const user = userEvent.setup();
    renderAt("/shop");

    await user.click(screen.getByRole("button", { name: "Yoghurt" }));
    expect(screen.getByRole("heading", { name: "Natural yoghurt" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Fresh whole milk" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Everything" }));
    await user.click(screen.getAllByRole("button", { name: "Add", exact: true })[0]);
    await user.click(screen.getByRole("button", { name: /continue to delivery/i }));
    await user.type(screen.getByLabelText("Your name"), "Alex Farmer");
    await user.type(screen.getByLabelText("M-Pesa phone number"), "0712345678");
    await user.type(screen.getByLabelText("Delivery location"), "Kiambu");
    await user.click(screen.getByRole("button", { name: /place preview order/i }));

    expect(await screen.findByRole("heading", { name: /your preview order is ready/i })).toBeInTheDocument();
    expect(screen.getByText(/does not send an order to a live service/i)).toBeInTheDocument();
  });

  it("renders a purpose-built cold-chain workspace page", () => {
    renderAt("/workspace/chilling/temperature");

    expect(screen.getByRole("heading", { name: "Temperature log", level: 1 })).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(within(table).getByText("Limuru Cooling Hub")).toBeInTheDocument();
    expect(within(table).getByText("3.8°C")).toBeInTheDocument();
  });

  it("shows the administration user and audit sections", async () => {
    const user = userEvent.setup();
    const { container } = renderAt("/workspace/admin/users");

    expect(screen.getByRole("heading", { name: "User management", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Users" })).toHaveAttribute("href", "/workspace/admin/users");
    const previousRoute = container.querySelector(".route-transition");
    await user.click(screen.getByRole("link", { name: "Audit log" }));
    expect(screen.getByRole("heading", { name: "Audit log", level: 1 })).toBeInTheDocument();
    expect(container.querySelector(".route-transition")).not.toBe(previousRoute);
  });

  it("provides account and security settings to every workspace role", async () => {
    const user = userEvent.setup();
    renderAt("/workspace/farmer/profile");

    expect(screen.getByRole("heading", { name: "Settings", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Account" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Security" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "System rules" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Security" }));
    expect(screen.getByRole("heading", { name: "Change password" })).toBeInTheDocument();
    expect(screen.getByText("Sign in to view active sessions.")).toBeInTheDocument();
  });

  it("applies saved appearance and language choices across the workspace", async () => {
    const user = userEvent.setup();
    renderAt("/workspace/admin/profile");

    await user.click(screen.getByRole("button", { name: "Light" }));
    expect(screen.getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Kiswahili" }));

    expect(within(screen.getByRole("navigation", { name: "Workspace navigation" })).getByRole("link", { name: "Watumiaji" })).toBeInTheDocument();
  });

  it("uses quality-specific fields and saves the selected batch grade", async () => {
    const user = userEvent.setup();
    renderAt("/workspace/admin/quality");

    await user.click(screen.getByRole("button", { name: /record quality test/i }));
    await user.type(screen.getByLabelText("Batch ID"), "BAT-0893");
    await user.type(screen.getByLabelText("Farmer and collection point"), "Amina Njeri · Limuru North");
    await user.type(screen.getByLabelText("Test time"), "09:15 AM");
    await user.type(screen.getByLabelText("Volume (litres)"), "125");
    await user.selectOptions(screen.getByLabelText("Status"), "Grade B");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    const table = screen.getByRole("table");
    expect(within(table).getByText("BAT-0893")).toBeInTheDocument();
    expect(within(table).getByText("Grade B")).toBeInTheDocument();
  });
});
