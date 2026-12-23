"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { providersHref, type SortKey } from "@/lib/catalog";

const OPTIONS: { id: SortKey; label: string }[] = [
  { id: "rating", label: "Highest rated" },
  { id: "price", label: "Price, lowest first" },
];

type Props = { category?: string; postcode?: string; sort: SortKey };

export function SortMenu({ category, postcode, sort }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (open) root.current?.querySelector<HTMLElement>('[role="menuitemradio"]')?.focus();
  }, [open]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!open) return;
    if (event.key === "Escape") {
      setOpen(false);
      button.current?.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = Array.from(root.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);
    const step = event.key === "ArrowDown" ? 1 : -1;
    const next = (items.indexOf(document.activeElement as HTMLElement) + step + items.length) % items.length;
    items[next]?.focus();
  }

  const current = OPTIONS.find((option) => option.id === sort) ?? OPTIONS[0];

  return (
    <div className="rel" ref={root} onKeyDown={onKeyDown}>
      <button
        ref={button}
        className="btn btn-secondary"
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name="sliders" />
        Sort: <span>{current.label}</span>
      </button>
      <div className="dropdown-menu menu-pop" role="menu" hidden={!open}>
        {OPTIONS.map((option) => (
          <Link
            key={option.id}
            className="dropdown-item"
            role="menuitemradio"
            aria-checked={option.id === sort}
            href={providersHref({ category, postcode, sort: option.id })}
            onClick={() => setOpen(false)}
          >
            {option.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
