export function OrganizationsEmptyArt() {
  return (
    <svg
      className="empty-art"
      viewBox="0 0 160 120"
      role="img"
      aria-label="Outline of an empty building with a plus sign"
    >
      <rect className="fill" x="36" y="24" width="88" height="80" rx="8" />
      <rect className="line" x="36" y="24" width="88" height="80" rx="8" />
      <path className="line" d="M56 48h12M92 48h12M56 68h12M92 68h12" />
      <path className="line" d="M70 104V84h20v20" />
      <path className="line" d="M80 8v12M74 14h12" />
    </svg>
  );
}
