import { render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@/test-user";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProviderProfile } from "./provider-profile";

type Svc = { id: string; name: string; price: string; pending: boolean };
type Pc = { code: string; pending: boolean };
type Profile = {
  id: string;
  name: string;
  services: Svc[];
  postcodes: Pc[];
  listed_in_search: boolean;
};

const live: Profile = {
  id: "p1",
  name: "Harbour Home Cleaning",
  services: [
    { id: "1", name: "Regular home clean (2 hours)", price: "90.00", pending: false },
    { id: "2", name: "End-of-lease clean", price: "380.00", pending: false },
  ],
  postcodes: [
    { code: "2000", pending: false },
    { code: "2007", pending: false },
  ],
  listed_in_search: true,
};

let profile: Profile;
let fetchMock: ReturnType<typeof vi.fn>;

function respond(body: unknown, status = 200) {
  return Promise.resolve(
    status === 204 ? new Response(null, { status }) : Response.json(body, { status }),
  );
}

beforeEach(() => {
  profile = structuredClone(live);
  fetchMock = vi.fn((url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    if (url === "/api/provider/profile") return respond(profile);
    if (method === "DELETE" && url.startsWith("/api/provider/services/")) {
      profile.services = profile.services.filter((s) => `/api/provider/services/${s.id}` !== url);
      profile.listed_in_search = profile.services.length > 0 && profile.postcodes.length > 0;
      return respond(null, 204);
    }
    if (method === "DELETE" && url.startsWith("/api/provider/postcodes/")) {
      profile.postcodes = profile.postcodes.filter((c) => `/api/provider/postcodes/${c.code}` !== url);
      profile.listed_in_search = profile.services.length > 0 && profile.postcodes.length > 0;
      return respond(null, 204);
    }
    if (method === "POST" && url === "/api/provider/postcodes") {
      const { code } = JSON.parse(String(init?.body));
      profile.postcodes.push({ code, pending: true });
      return respond({ code, pending: true }, 201);
    }
    if (method === "POST" && url === "/api/provider/services") {
      const { name, price } = JSON.parse(String(init?.body));
      const price2 = Number(price).toFixed(2);
      profile.services.push({ id: "9", name, price: price2, pending: true });
      return respond({ id: "9", name, price: price2, pending: true }, 201);
    }
    if (method === "PUT" && url === "/api/provider/services/1") {
      const { name, price } = JSON.parse(String(init?.body));
      Object.assign(profile.services[0], { name, price: Number(price).toFixed(2), pending: true });
      return respond(profile.services[0]);
    }
    return respond({}, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe("Provider profile", () => {
  it("shows busy skeletons while loading", () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    const { container } = render(<ProviderProfile />);
    const busy = container.querySelector('[aria-busy="true"]');
    expect(busy).not.toBeNull();
    expect(busy!.querySelectorAll(".skeleton")).toHaveLength(4);
  });

  it("lists each service with its price and shows the profile as listed", async () => {
    render(<ProviderProfile />);
    expect(await screen.findByText("Regular home clean (2 hours)")).toBeInTheDocument();
    expect(screen.getByText("$90.00")).toBeInTheDocument();
    expect(screen.getByText("$380.00")).toBeInTheDocument();
    expect(screen.getByText("Listed in search")).toBeInTheDocument();
    expect(screen.queryByText("Awaiting approval")).not.toBeInTheDocument();
  });

  it("flags pending changes and counts them", async () => {
    profile.services[0] = { ...profile.services[0], price: "95.00", pending: true };
    profile.postcodes.push({ code: "2031", pending: true });
    render(<ProviderProfile />);
    expect(await screen.findByText("Regular home clean (2 hours)")).toBeInTheDocument();
    expect(screen.getAllByText("Awaiting approval")).toHaveLength(2);
    expect(screen.getByRole("status")).toHaveTextContent("2 changes are awaiting approval");
  });

  it("shows an error with a retry when the profile does not load", async () => {
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("down")));
    const user = userEvent.setup();
    render(<ProviderProfile />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Your profile didn't load.");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Regular home clean (2 hours)")).toBeInTheDocument();
  });

  it("removes a service after confirming and shows a toast", async () => {
    const user = userEvent.setup();
    render(<ProviderProfile />);
    await user.click(
      await screen.findByRole("button", { name: "Remove Regular home clean (2 hours)" }),
    );
    await user.click(screen.getByRole("button", { name: "Remove service" }));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/provider/services/1",
      expect.objectContaining({ method: "DELETE" }),
    );
    await waitFor(() =>
      expect(screen.queryByText("Regular home clean (2 hours)")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Removed. Customers no longer find it in search.")).toBeInTheDocument();
  });

  it("keeps the profile with an empty state and hidden status after the last removals", async () => {
    profile.services = [profile.services[0]];
    profile.postcodes = [profile.postcodes[0]];
    const user = userEvent.setup();
    render(<ProviderProfile />);
    await user.click(
      await screen.findByRole("button", { name: "Remove Regular home clean (2 hours)" }),
    );
    await user.click(screen.getByRole("button", { name: "Remove service" }));
    await user.click(await screen.findByRole("button", { name: "Remove postcode 2000" }));
    await user.click(screen.getByRole("button", { name: "Remove postcode" }));
    expect(await screen.findByText("No services listed")).toBeInTheDocument();
    expect(screen.getByText("No postcodes yet.", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Hidden from search")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Postcodes served" })).toBeInTheDocument();
  });

  it("explains that approved items are what make a profile listed", async () => {
    profile.services = [{ id: "5", name: "Carpet", price: "55.00", pending: true }];
    profile.postcodes = [{ code: "2000", pending: true }];
    profile.listed_in_search = false;
    render(<ProviderProfile />);
    expect(await screen.findByText("Hidden from search")).toBeInTheDocument();
    expect(screen.getByText("Waiting for approval", { exact: false })).toBeInTheDocument();
  });

  it("adds a postcode and rejects a malformed one without a request", async () => {
    const user = userEvent.setup();
    render(<ProviderProfile />);
    const input = await screen.findByLabelText("Add a postcode");
    await user.type(input, "20");
    await user.click(screen.getByRole("button", { name: "Add postcode" }));
    expect(screen.getByText("Enter a 4-digit postcode, like 2000.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith("/api/provider/postcodes", expect.anything());
    await user.clear(input);
    await user.type(input, "2031");
    await user.click(screen.getByRole("button", { name: "Add postcode" }));
    expect(await screen.findByRole("button", { name: "Remove postcode 2031" })).toBeInTheDocument();
  });

  it("adds a service from the dialog and shows it as awaiting approval", async () => {
    const user = userEvent.setup();
    render(<ProviderProfile />);
    await user.click((await screen.findAllByRole("button", { name: "Add a service" }))[0]);
    await user.type(screen.getByLabelText("Service name"), "Carpet clean");
    await user.type(screen.getByLabelText(/Fixed price/), "89.50");
    await user.click(screen.getByRole("button", { name: "Save service" }));
    expect(await screen.findByText("Carpet clean")).toBeInTheDocument();
    expect(screen.getByText("$89.50")).toBeInTheDocument();
    expect(screen.getByText("Awaiting approval")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/provider/services",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "Carpet clean", price: "89.50" }),
      }),
    );
  });

  it("shows the server's price message on the price field", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation((url: string, init?: RequestInit) =>
      url === "/api/provider/profile"
        ? respond(profile)
        : init?.method === "POST"
          ? respond(
              { detail: [{ loc: ["body", "price"], msg: "Value error, Price is too large" }] },
              422,
            )
          : respond({}, 404),
    );
    render(<ProviderProfile />);
    await user.click((await screen.findAllByRole("button", { name: "Add a service" }))[0]);
    await user.type(screen.getByLabelText("Service name"), "Big");
    await user.type(screen.getByLabelText(/Fixed price/), "5");
    await user.click(screen.getByRole("button", { name: "Save service" }));
    const dialog = screen.getByRole("dialog");
    expect(await within(dialog).findByText("Price is too large")).toBeInTheDocument();
  });
});
