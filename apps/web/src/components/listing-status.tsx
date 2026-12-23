import type { Profile } from "@/lib/provider-api";

function hiddenReason({ services, postcodes }: Profile): string {
  if (services.length === 0 && postcodes.length === 0) {
    return "You have no services and no postcodes. Customers can't find you until you add a service and a postcode.";
  }
  if (services.length === 0) {
    return "You have no services. Customers can't find you until you add a service.";
  }
  if (postcodes.length === 0) {
    return "You have no postcodes. Customers can't find you until you add a postcode.";
  }
  return "Waiting for approval. Customers can't find you until operations staff approve a service and a postcode.";
}

export function ListingStatus({ profile }: { profile: Profile }) {
  return (
    <div className="panel">
      <h2 className="text-lg">Customer search</h2>
      {profile.listed_in_search ? (
        <>
          <span className="badge badge-success">Listed in search</span>
          <p className="text-muted text-sm">
            Customers searching for one of your services at a postcode you serve can find you.
          </p>
        </>
      ) : (
        <>
          <span className="badge badge-danger">Hidden from search</span>
          <p className="text-muted text-sm">{hiddenReason(profile)} Your profile is still here.</p>
        </>
      )}
    </div>
  );
}

export function BookingsNote() {
  return (
    <div className="panel">
      <h2 className="text-lg">Existing bookings</h2>
      <p className="text-muted text-sm">
        Changing a price or removing a service or postcode never changes a booking that is already
        made.
      </p>
    </div>
  );
}
