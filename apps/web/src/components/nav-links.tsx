"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon } from "./icon";

const SCREENS = [
  { label: "Organizations", href: "/organizations", icon: "users" },
  { label: "Expenses", href: "/expenses", icon: "tag" },
  { label: "Categories & Budgets", href: "/categories-budgets", icon: "sliders" },
  { label: "Approvals", href: "/approvals", icon: "check" },
  { label: "Reports", href: "/reports", icon: "cal" },
] as const;

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav className="hdr-nav" aria-label="Main">
      {SCREENS.map(({ label, href, icon }) => {
        const current = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            className="btn btn-ghost"
            href={href}
            aria-current={current ? "page" : undefined}
          >
            <Icon name={icon} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
