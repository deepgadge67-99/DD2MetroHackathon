import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default Leaflet marker icons under Vite bundling
const createIcon = (color) =>
  L.divIcon({
    className: 'ddd-map-marker',
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:${color};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });

const parkingIcon = createIcon('#0f766e');
const selectedIcon = createIcon('#059669');
const destinationIcon = createIcon('#ea580c');
const captainIcon = createIcon('#2563eb');

export function ParkingMap({
  locations = [],
  selectedLocationId = null,
  onSelectLocation = null,
  destination = null,
  captainLocation = null,
  height = '340px',
}) {
  const defaultCenter = [18.5204, 73.848];
  const center =
    locations.find((l) => l.id === selectedLocationId)
      ? [
          locations.find((l) => l.id === selectedLocationId).latitude,
          locations.find((l) => l.id === selectedLocationId).longitude,
        ]
      : locations[0]
        ? [locations[0].latitude, locations[0].longitude]
        : destination
          ? [destination.latitude, destination.longitude]
          : defaultCenter;

  return (
    <figure className="m-0">
      <div
        className="w-full overflow-hidden rounded-2xl border border-brand-200 shadow-sm bg-brand-50"
        style={{ height }}
        role="region"
        aria-label="Interactive OpenStreetMap showing approved parking locations and trip points"
      >
        <MapContainer center={center} zoom={14} style={{ width: '100%', height: '100%' }} scrollWheelZoom={false}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {locations.map((loc) => {
            const isSelected = loc.id === selectedLocationId;
            return (
              <Marker
                key={loc.id}
                position={[loc.latitude, loc.longitude]}
                icon={isSelected ? selectedIcon : parkingIcon}
                eventHandlers={
                  onSelectLocation
                    ? {
                        click: () => onSelectLocation(loc),
                      }
                    : undefined
                }
              >
                <Popup>
                  <div className="text-sm">
                    <p className="font-bold text-brand-900">{loc.name}</p>
                    <p className="text-xs text-stone-600">{loc.address}</p>
                    <p className="text-xs mt-1 font-semibold text-emerald-700">
                      {loc.availableSlots}/{loc.totalSlots} slots open
                      {loc.wheelchairFriendly ? ' · Wheelchair Friendly' : ''}
                    </p>
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {destination && (
            <>
              <Marker position={[destination.latitude, destination.longitude]} icon={destinationIcon}>
                <Popup>
                  <div className="text-sm">
                    <p className="font-bold text-orange-800">Destination: {destination.name}</p>
                    <p className="text-xs text-stone-600">{destination.address}</p>
                  </div>
                </Popup>
              </Marker>
              <Circle
                center={[destination.latitude, destination.longitude]}
                radius={80}
                pathOptions={{ color: '#ea580c', fillColor: '#fdba74', fillOpacity: 0.25 }}
              />
            </>
          )}

          {captainLocation && (
            <Marker position={[captainLocation.latitude, captainLocation.longitude]} icon={captainIcon}>
              <Popup>
                <div className="text-sm">
                  <p className="font-bold text-blue-800">Captain (Opt-in GPS)</p>
                  <p className="text-xs text-stone-600">Updated: {new Date(captainLocation.updatedAt).toLocaleTimeString()}</p>
                </div>
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>
      <figcaption className="text-xs text-stone-600 mt-2 flex flex-wrap items-center gap-4">
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-brand-700 inline-block" aria-hidden="true" /> Approved Parking</span>
        {destination && <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-orange-600 inline-block" aria-hidden="true" /> Destination</span>}
        {captainLocation && <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-blue-600 inline-block" aria-hidden="true" /> Live Opt-in GPS</span>}
      </figcaption>
    </figure>
  );
}
