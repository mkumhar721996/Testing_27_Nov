import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SketchTool } from "./sketch-tool";

const EMPTY = "Choose a PNG, JPEG or WebP image up to 10 MB to see it as a line drawing.";
const FORMATS = [
  ["png", "image/png"],
  ["jpeg", "image/jpeg"],
  ["webp", "image/webp"],
] as const;

let created: Blob[];
let urlCount: number;
const revoke = vi.fn();

beforeEach(() => {
  created = [];
  urlCount = 0;
  revoke.mockReset();
  URL.createObjectURL = vi.fn((b: Blob) => {
    created.push(b);
    return `blob:sketch-${++urlCount}`;
  });
  URL.revokeObjectURL = revoke;
});
afterEach(() => vi.unstubAllGlobals());

const pngResponse = (bytes = [137, 80, 78, 71]) =>
  new Response(new Uint8Array(bytes), { headers: { "content-type": "image/png" } });

function stubFetch(...responses: Response[]) {
  const fn = vi.fn();
  for (const r of responses) fn.mockResolvedValueOnce(r);
  vi.stubGlobal("fetch", fn);
  return fn;
}

function choose(name: string, type: string) {
  const input = screen.getByLabelText("Image file") as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(["x"], name, { type })] } });
}

const create = () => fireEvent.click(screen.getByRole("button", { name: "Create sketch" }));

describe("SketchTool", () => {
  it("starts empty with the button disabled until a file is chosen", () => {
    render(<SketchTool />);
    expect(screen.getByText(EMPTY)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create sketch" })).toBeDisabled();
    expect(screen.getByLabelText("Image file")).toHaveAttribute(
      "accept",
      "image/png,image/jpeg,image/webp",
    );
    choose("cat.png", "image/png");
    expect(screen.getByRole("button", { name: "Create sketch" })).toBeEnabled();
  });

  it.each(FORMATS)("shows a line drawing for a %s upload", async (ext, type) => {
    const fetchMock = stubFetch(pngResponse());
    render(<SketchTool />);
    choose(`cat.${ext}`, type);
    create();
    expect(
      await screen.findByRole("img", { name: `Line drawing of cat.${ext}` }),
    ).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/sketch");
    expect((init.body as FormData).get("file")).toBeInstanceOf(File);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a busy region and a disabled button while the sketch is made", async () => {
    let resolve: (r: Response) => void = () => {};
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise<Response>((r) => (resolve = r))));
    const { container } = render(<SketchTool />);
    choose("cat.png", "image/png");
    create();
    expect(await screen.findByRole("button", { name: "Creating sketch" })).toBeDisabled();
    expect(container.querySelector('[aria-busy="true"] .skeleton')).not.toBeNull();
    resolve(pngResponse());
    expect(await screen.findByRole("img")).toBeInTheDocument();
  });

  describe.each(FORMATS)("%s errors", (ext, type) => {
    it.each([
      [413, "too_large", /too large/i],
      [415, "unsupported_type", /not supported/i],
      [422, "unreadable", /could not be read/i],
    ])("status %i (%s) shows the message and no sketch", async (status, code, message) => {
      stubFetch(Response.json({ code }, { status }));
      render(<SketchTool />);
      choose(`cat.${ext}`, type);
      create();
      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(screen.queryByRole("img")).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Download PNG" })).not.toBeInTheDocument();
    });
  });

  it("uses a generic message for 401, server errors and network failures", async () => {
    stubFetch(new Response(null, { status: 401 }), new Response(null, { status: 502 }));
    render(<SketchTool />);
    choose("cat.png", "image/png");
    create();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The sketch could not be created. Try again.",
    );
    create();
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be created");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    create();
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be created");
  });

  it("removes an earlier sketch and revokes its URL when the next try fails", async () => {
    stubFetch(pngResponse(), Response.json({ code: "unsupported_type" }, { status: 415 }));
    render(<SketchTool />);
    choose("cat.png", "image/png");
    create();
    await screen.findByRole("img", { name: /line drawing/i });
    choose("dog.gif", "image/gif");
    create();
    expect(await screen.findByRole("alert")).toHaveTextContent(/not supported/i);
    expect(screen.queryByRole("img", { name: /line drawing/i })).not.toBeInTheDocument();
    expect(revoke).toHaveBeenCalledWith("blob:sketch-1");
  });

  it("offers the sketch as a PNG download", async () => {
    stubFetch(pngResponse([1, 2, 3, 4]));
    render(<SketchTool />);
    choose("cat.png", "image/png");
    create();
    const link = await screen.findByRole("link", { name: "Download PNG" });
    expect(link).toHaveAttribute("download", "sketch.png");
    expect(link.getAttribute("href")).toMatch(/^blob:/);
    expect(new Uint8Array(await created[0].arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4]));
  });

  it("keeps nothing: a fresh render is empty, storage is untouched, the URL is revoked", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const cookie = vi.spyOn(document, "cookie", "set");
    stubFetch(pngResponse());
    const first = render(<SketchTool />);
    choose("cat.png", "image/png");
    create();
    await screen.findByRole("img");
    first.unmount();
    expect(revoke).toHaveBeenCalledWith("blob:sketch-1");

    render(<SketchTool />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText(EMPTY)).toBeInTheDocument();
    expect(setItem).not.toHaveBeenCalled();
    expect(cookie).not.toHaveBeenCalled();
  });
});
