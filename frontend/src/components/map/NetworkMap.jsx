import { useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Tooltip, useMap } from "react-leaflet";


function Recenter({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

export function clusterColor(area) {
  if (!area) return "#20D4F2";
  if (area.severityRatio >= 0.4) return "#F15B68";
  if (area.severityRatio >= 0.2) return "#F5B942";
  if (area.count >= 4) return "#24D18A";
  return "#1677FF";
}

/**
 * Dark geospatial layer over OpenStreetMap tiles. Cluster size is report volume;
 * colour is the reported severity mix — not a confirmed infrastructure state.
 */
export default function NetworkMap({
  areas = [],
  center = [21.1, 78.9],
  zoom = 5,
  height = 420,
  onSelect,
  selectedArea,
  showHeat = true,
  showMarkers = true,
  interactive = true,
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border/70" style={{ height }}>
      <MapContainer
        center={center}
        zoom={zoom}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom={interactive}
        dragging={interactive}
        zoomControl={interactive}
        attributionControl
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap contributors"
          maxZoom={19}
        />
        <Recenter center={center} zoom={zoom} />

        {showHeat &&
          areas.map((a) => (
            <CircleMarker
              key={`heat-${a.cell}`}
              center={[a.latitude, a.longitude]}
              radius={Math.min(52, 16 + a.count * 3.4)}
              pathOptions={{
                color: clusterColor(a),
                fillColor: clusterColor(a),
                fillOpacity: 0.1,
                interactive: false,
                weight: 0,
              }}
            />
          ))}

        {showMarkers &&
          areas.map((a) => (
            <CircleMarker
              key={a.cell}
              center={[a.latitude, a.longitude]}
              radius={Math.min(22, 6 + a.count * 1.4)}
              pathOptions={{
                color: selectedArea === a.cell ? "#F3F7FF" : clusterColor(a),
                fillColor: clusterColor(a),
                fillOpacity: 0.75,
                weight: selectedArea === a.cell ? 2 : 1.2,
              }}
              eventHandlers={{ click: () => onSelect?.(a) }}
            >
              <Tooltip direction="top" offset={[0, -6]} opacity={1}>
                <span style={{ fontSize: 11, fontWeight: 600 }}>{a.cell}</span>
                <br />
                <span style={{ fontSize: 10 }}>
                  {a.count} report{a.count === 1 ? "" : "s"}
                </span>
              </Tooltip>
            </CircleMarker>
          ))}
      </MapContainer>
    </div>
  );
}