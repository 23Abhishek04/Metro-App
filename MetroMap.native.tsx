// Native fallback for the current PC-first prototype.
// The browser uses Leaflet + OpenStreetMap in MetroMap.web.tsx.
// For an Android release, replace this component with MapLibre Native
// and configure its OpenStreetMap-compatible style before building the APK.
import React from "react";
import { View, Text, StyleSheet } from "react-native";

type Props = { location: { latitude: number; longitude: number } | null; zoom: number; recenterKey?: number };

export default function MetroMap({ location }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>OpenStreetMap preview</Text>
      <Text style={styles.message}>
        The interactive Leaflet map is enabled in the PC browser preview.
      </Text>
      <Text style={styles.coordinates}>
        {location
          ? `Current location: ${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`
          : "Waiting for location permission…"}
      </Text>
      <Text style={styles.message}>Android MapLibre integration will be configured before the Android build.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "#E9EDF0" },
  title: { fontSize: 17, fontWeight: "700", color: "#17243A", marginBottom: 8 },
  message: { fontSize: 13, color: "#718096", textAlign: "center", marginTop: 5 },
  coordinates: { fontSize: 12, color: "#2868C7", marginTop: 12, textAlign: "center" },
});
