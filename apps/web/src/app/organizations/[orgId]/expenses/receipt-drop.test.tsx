import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ReceiptDrop, type CurrentReceipt } from "./receipt-drop";

const MB10 = 10 * 1024 * 1024;

function file(name: string, type: string, size = 100) {
  const f = new File(["x"], name, { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
}

function choose(f: File) {
  fireEvent.change(document.querySelector("input[type=file]") as HTMLInputElement, {
    target: { files: [f] },
  });
}

const attached: CurrentReceipt = {
  name: "first.pdf",
  size: 1024,
  type: "application/pdf",
  previewUrl: "/api/receipt",
};

function setup(current: CurrentReceipt | null = null, extra: object = {}) {
  const onAttach = vi.fn();
  const onRemove = vi.fn();
  render(<ReceiptDrop current={current} onAttach={onAttach} onRemove={onRemove} {...extra} />);
  return { onAttach, onRemove };
}

describe("ReceiptDrop", () => {
  it("attaches a PDF of exactly 10 MB", () => {
    const { onAttach } = setup();
    choose(file("a.pdf", "application/pdf", MB10));
    expect(onAttach).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows an inline error beside the drop area for a file over 10 MB and attaches nothing", () => {
    const { onAttach } = setup();
    choose(file("big.pdf", "application/pdf", MB10 + 1));
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Receipts can be up to 10 MB");
    expect(alert.closest(".field")).toContainElement(document.querySelector(".drop") as HTMLElement);
    expect(document.querySelector(".drop")).toHaveClass("is-invalid");
    expect(onAttach).not.toHaveBeenCalled();
  });

  it("refuses a file that is neither an image nor a PDF", () => {
    const { onAttach } = setup();
    choose(file("expense-notes.docx", "application/msword"));
    expect(screen.getByRole("alert")).toHaveTextContent("expense-notes.docx is not an image or a PDF");
    expect(onAttach).not.toHaveBeenCalled();
  });

  it("refuses a second receipt and keeps the existing one", () => {
    const { onAttach } = setup(attached);
    choose(file("second.pdf", "application/pdf"));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Only one receipt can be attached to an expense. first.pdf is still attached. Remove it first to use second.pdf.",
    );
    expect(onAttach).not.toHaveBeenCalled();
    expect(screen.getByText("first.pdf")).toBeInTheDocument();
  });

  it("shows an error handed in by the form beside the drop area", () => {
    setup(null, { error: "This expense already has a receipt." });
    expect(screen.getByRole("alert")).toHaveTextContent("This expense already has a receipt.");
  });

  it("offers Remove receipt and calls onRemove", () => {
    const { onRemove } = setup(attached);
    fireEvent.click(screen.getByRole("button", { name: "Remove receipt" }));
    expect(onRemove).toHaveBeenCalled();
  });

  it("shows an image preview with alt text, and no actions when locked", () => {
    setup({ ...attached, name: "lunch.png", type: "image/png" }, { locked: true });
    expect(screen.getByAltText("Preview of lunch.png")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("links to a PDF receipt", () => {
    setup(attached);
    expect(screen.getByRole("link", { name: "Open receipt" })).toHaveAttribute("href", "/api/receipt");
  });
});
