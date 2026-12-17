import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CreateUserDialog from "../components/CreateUserDialog.jsx";

describe("CreateUserDialog", () => {
  it("submits a normalized admin account request", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(<CreateUserDialog onClose={onClose} onSave={onSave} />);

    await user.type(screen.getByLabelText("Full name"), "Test Admin");
    await user.type(screen.getByLabelText("Email"), "TEST@example.test");
    await user.selectOptions(screen.getByLabelText("Role"), "admin");
    await user.click(screen.getByRole("button", { name: "Create user" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith({
      name: "Test Admin",
      email: "test@example.test",
      role: "admin",
    }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
