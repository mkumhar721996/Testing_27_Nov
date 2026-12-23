import { render, screen } from "@testing-library/react";
import { userEvent } from "@/test-user";
import { describe, expect, it, vi } from "vitest";
import { ServiceDialog } from "./service-dialog";

function setup(onSave = vi.fn().mockResolvedValue({})) {
  const onClose = vi.fn();
  render(<ServiceDialog onSave={onSave} onClose={onClose} />);
  return { onSave, onClose, user: userEvent.setup() };
}

describe("ServiceDialog", () => {
  it("moves focus to the name field and closes on Escape and Cancel", async () => {
    const { onClose, user } = setup();
    expect(screen.getByLabelText("Service name")).toHaveFocus();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["0", "The price must be more than $0."],
    ["-5", "The price must be more than $0."],
    ["abc", "Enter the price in numbers only, like 90 or 89.50."],
    ["89.505", "Use up to two decimal places, like 89.50."],
  ])("rejects the price %s with a message and sends nothing", async (price, message) => {
    const { onSave, user } = setup();
    await user.type(screen.getByLabelText("Service name"), "Clean");
    await user.type(screen.getByLabelText(/Fixed price/), price);
    await user.click(screen.getByRole("button", { name: "Save service" }));
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("asks for a service name", async () => {
    const { onSave, user } = setup();
    await user.type(screen.getByLabelText(/Fixed price/), "90");
    await user.click(screen.getByRole("button", { name: "Save service" }));
    expect(screen.getByText("Enter a service name.")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("saves a valid service with the price as typed, minus a leading dollar sign", async () => {
    const { onSave, user } = setup();
    await user.type(screen.getByLabelText("Service name"), "  Clean ");
    await user.type(screen.getByLabelText(/Fixed price/), "$89.50");
    await user.click(screen.getByRole("button", { name: "Save service" }));
    expect(onSave).toHaveBeenCalledWith("Clean", "89.50");
  });
});
