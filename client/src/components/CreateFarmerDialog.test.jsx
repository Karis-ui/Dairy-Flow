import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useAuth } from "../context/AuthContext.jsx";
import CreateFarmerDialog from "./CreateFarmerDialog.jsx";

vi.mock("../context/AuthContext.jsx", () => ({ useAuth: vi.fn() }));

describe("CreateFarmerDialog", () => {
  it("creates a collection-point farmer profile with the verified signup phone", async () => {
    useAuth.mockReturnValue({ user: { role: "collection_clerk" } });
    const onSave = vi.fn().mockResolvedValue({});
    const onClose = vi.fn();

    render(<CreateFarmerDialog onSave={onSave} onClose={onClose} />);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Peter Mwangi" } });
    fireEvent.change(screen.getByLabelText("Mobile phone"), { target: { value: "0712345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Create farmer profile" }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({ name: "Peter Mwangi", phone: "0712345678" });
      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
