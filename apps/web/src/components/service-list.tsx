import type { Service } from "@/lib/provider-api";
import { Icon } from "./icon";

type Props = {
  services: Service[];
  onAdd: () => void;
  onEdit: (service: Service) => void;
  onRemove: (service: Service) => void;
};

const money = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" });

export function ServiceList({ services, onAdd, onEdit, onRemove }: Props) {
  return (
    <section aria-labelledby="h-services">
      <div className="cluster cluster-between svc-heading">
        <h2 id="h-services" className="text-xl">
          Services and prices
        </h2>
        {services.length > 0 && (
          <button className="btn btn-primary" type="button" onClick={onAdd}>
            <Icon name="plus" />
            Add a service
          </button>
        )}
      </div>
      {services.length === 0 ? (
        <div className="empty-state svc-list">
          <h3 className="text-lg">No services listed</h3>
          <p>
            Add the services you offer and a fixed price for each. Your profile stays here while you
            set them up.
          </p>
          <button className="btn btn-primary" type="button" onClick={onAdd}>
            Add a service
          </button>
        </div>
      ) : (
        <div className="svc-list" role="list">
          {services.map((service) => (
            <div className="svc" role="listitem" key={service.id}>
              <div className="svc-main">
                <span className="svc-name">{service.name}</span>
                {service.pending && <span className="badge badge-warning">Awaiting approval</span>}
              </div>
              <div className="svc-end">
                <span className="svc-price">{money.format(Number(service.price))}</span>
                <button
                  className="btn btn-secondary btn-sm"
                  type="button"
                  aria-label={`Edit ${service.name}`}
                  onClick={() => onEdit(service)}
                >
                  Edit
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  type="button"
                  aria-label={`Remove ${service.name}`}
                  onClick={() => onRemove(service)}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
