import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ProviderProfile } from "@/lib/providers";
import { ProviderProfileView } from "./provider-profile";

const svc = (name: string, price_cents: number) => ({
  id: name,
  name,
  price_cents,
  currency: "AUD",
});

const full: ProviderProfile = {
  id: "p1",
  name: "Harbour Home Cleaning",
  short_description: "Family-run team doing regular home and end-of-lease cleans.",
  photo_url: "https://img.example/p.jpg",
  rating: { average: 4.8, count: 126 },
  services: [
    svc("Regular home clean (2 hours)", 9000),
    svc("End-of-lease clean", 38000),
    svc("Oven and rangehood deep clean", 12000),
    svc("Window cleaning", 6500),
  ],
  postcodes: ["2000", "2007", "2010"],
};

const sparse: ProviderProfile = {
  ...full,
  name: "Fresh Start Services",
  short_description: null,
  photo_url: null,
  rating: null,
  services: [svc("Office clean", 16000)],
};

describe("ProviderProfileView", () => {
  it("shows the name, description and photo", () => {
    render(<ProviderProfileView profile={full} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Harbour Home Cleaning" }),
    ).toBeInTheDocument();
    expect(screen.getByText(full.short_description!)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Photo of Harbour Home Cleaning" })).toHaveAttribute(
      "src",
      "https://img.example/p.jpg",
    );
  });

  it("shows the average rating and review count", () => {
    render(<ProviderProfileView profile={full} />);
    expect(screen.getByText("4.8 of 5")).toBeInTheDocument();
    expect(screen.getByText("(126 reviews)")).toBeInTheDocument();
  });

  it("uses the singular for one review", () => {
    render(<ProviderProfileView profile={{ ...full, rating: { average: 5, count: 1 } }} />);
    expect(screen.getByText("5.0 of 5")).toBeInTheDocument();
    expect(screen.getByText("(1 review)")).toBeInTheDocument();
  });

  it("lists every service with its fixed price beside it", () => {
    render(<ProviderProfileView profile={full} />);
    const list = screen.getByRole("list", { name: /services/i });
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    const row = screen.getByText("End-of-lease clean").closest(".svc") as HTMLElement;
    expect(within(row).getByText("$380.00")).toBeInTheDocument();
  });

  it("does not list a removed service", () => {
    const without = { ...full, services: full.services.filter((s) => s.name !== "Window cleaning") };
    render(<ProviderProfileView profile={without} />);
    expect(screen.queryByText("Window cleaning")).not.toBeInTheDocument();
  });

  it("lists every postcode served", () => {
    render(<ProviderProfileView profile={full} />);
    const items = within(screen.getByRole("list", { name: "Postcodes served" })).getAllByRole(
      "listitem",
    );
    expect(items.map((e) => e.textContent)).toEqual(["2000", "2007", "2010"]);
  });

  it("shows No ratings yet in place of the rating", () => {
    render(<ProviderProfileView profile={sparse} />);
    expect(screen.getByText("No ratings yet")).toBeInTheDocument();
    expect(screen.queryByText(/of 5/)).not.toBeInTheDocument();
  });

  it("hides the photo area and description line when there are none", () => {
    const { container } = render(<ProviderProfileView profile={sparse} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(container.querySelector(".photo")).toBeNull();
    expect(screen.queryByTestId("provider-description")).not.toBeInTheDocument();
  });

  it("says so when there are no services or postcodes", () => {
    render(<ProviderProfileView profile={{ ...full, services: [], postcodes: [] }} />);
    expect(screen.getByText("This provider has not listed any services yet.")).toBeInTheDocument();
    expect(screen.getByText("No postcodes listed yet.")).toBeInTheDocument();
  });
});
