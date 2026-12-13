import React, { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Browser map powered by OpenStreetMap. No Google Maps API key is required.
type Props = {
  location: { latitude: number; longitude: number } | null;
  zoom: number;
  recenterKey?: number;
};

const DEFAULT_CENTER: [number, number] = [17.385, 78.4867]; // Hyderabad fallback
const MIN_ZOOM = 3;
const MAX_ZOOM = 19;

const userIcon = L.divIcon({
  className: "metro-user-marker",
  html: `
    <span style="
      display:block;
      width:18px;
      height:18px;
      box-sizing:border-box;
      border:3px solid #fff;
      border-radius:50%;
      background:#2868C7;
      box-shadow:0 1px 8px rgba(23,36,58,.45);
    "></span>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function MapController({ location, zoom, recenterKey }: Props) {
  const map = useMap();

  // Leaflet sometimes measures a map before its flex/animated parent has
  // reached its final size. Recalculate after mount and whenever it resizes.
  useEffect(() => {
    const invalidate = () => {
      window.requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    };

    invalidate();

    let observer: ResizeObserver | undefined;
    const container = map.getContainer();

    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(invalidate);
      observer.observe(container);
      if (container.parentElement) observer.observe(container.parentElement);
    }

    window.addEventListener("resize", invalidate);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", invalidate);
    };
  }, [map]);

  // Follow live GPS updates without resetting the user's zoom level.
  useEffect(() => {
    if (!location) return;

    map.flyTo(
      [location.latitude, location.longitude],
      Math.max(map.getZoom(), 15),
      { duration: 0.8 }
    );
  }, [location?.latitude, location?.longitude, map]);

  // Recenter even when the GPS coordinates have not changed.
  useEffect(() => {
    if (!location || recenterKey === undefined) return;

    map.flyTo(
      [location.latitude, location.longitude],
      Math.max(map.getZoom(), 16),
      { duration: 0.8 }
    );
  }, [recenterKey, map]);

  // `zoom` is a relative UI control value (normally around 1).
  useEffect(() => {
    const targetZoom = Math.max(
      MIN_ZOOM,
      Math.min(MAX_ZOOM, Math.round(13 + Math.log2(Math.max(0.01, zoom))))
    );
    if (map.getZoom() !== targetZoom) {
      map.setZoom(targetZoom, { animate: true });
    }
  }, [zoom, map]);

  return null;
}

export default function MetroMap({ location, zoom, recenterKey }: Props) {
  const center: [number, number] = location
    ? [location.latitude, location.longitude]
    : DEFAULT_CENTER;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        minHeight: 0,
        overflow: "hidden",
        background: "#E9EDF0",
        isolation: "isolate",
      }}
    >
      <MapContainer
        center={center}
        zoom={location ? 15 : 12}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        scrollWheelZoom
        zoomControl={false}
        attributionControl
        style={{
          width: "100%",
          height: "100%",
          minHeight: "100%",
          background: "#E9EDF0",
          cursor: "grab",
        }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={MAX_ZOOM}
          tileSize={256}
          updateWhenIdle
          keepBuffer={3}
        />

        {location && (
          <>
            <Circle
              center={center}
              radius={35}
              pathOptions={{
                color: "#2868C7",
                fillColor: "#2868C7",
                fillOpacity: 0.12,
                weight: 1.5,
              }}
            />
            <Marker
              position={center}
              icon={userIcon}
              title="Your current location"
              alt="Your current location"
            />
          </>
        )}

        <MapController
          location={location}
          zoom={zoom}
          recenterKey={recenterKey}
        />
      </MapContainer>
    </div>
  );
}
