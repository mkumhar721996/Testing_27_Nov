import { formatPrice, type ProviderProfile } from "@/lib/providers";

export function ProviderProfileView({ profile }: { profile: ProviderProfile }) {
  const { rating } = profile;
  return (
    <div className="profile">
      <div className="stack">
        <div className="ident">
          {profile.photo_url && (
            <div className="photo">
              {/* eslint-disable-next-line @next/next/no-img-element -- provider-supplied URL, host unknown */}
              <img src={profile.photo_url} alt={`Photo of ${profile.name}`} />
            </div>
          )}
          <h1 className="page-title">{profile.name}</h1>
          {profile.short_description && (
            <p className="text-muted" data-testid="provider-description">
              {profile.short_description}
            </p>
          )}
        </div>
        <section aria-labelledby="provider-services-heading">
          <h2 id="provider-services-heading" className="text-xl">
            Services and prices
          </h2>
          <p className="text-muted text-sm">Fixed prices, as the provider has set them today.</p>
          {profile.services.length === 0 ? (
            <div className="empty-state">
              <p>This provider has not listed any services yet.</p>
            </div>
          ) : (
            <ul className="svc-list" aria-labelledby="provider-services-heading">
              {profile.services.map((s) => (
                <li className="svc" key={s.id}>
                  <span className="svc-name">{s.name}</span>
                  <span className="svc-price">{formatPrice(s.price_cents, s.currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <aside className="stack" aria-label="Rating and area">
        <div className="panel">
          <h2 className="text-lg">Rating</h2>
          {rating ? (
            <p>
              <span className="text-2xl font-semibold">{rating.average.toFixed(1)} of 5</span>{" "}
              <span className="text-muted text-sm">
                ({rating.count} {rating.count === 1 ? "review" : "reviews"})
              </span>
            </p>
          ) : (
            <p>No ratings yet</p>
          )}
        </div>
        <div className="panel">
          <h2 className="text-lg">Postcodes served</h2>
          {profile.postcodes.length === 0 ? (
            <p className="text-muted">No postcodes listed yet.</p>
          ) : (
            <ul className="chips" aria-label="Postcodes served">
              {profile.postcodes.map((code) => (
                <li className="chip" key={code}>
                  {code}
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
