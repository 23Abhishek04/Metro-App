import React, { useEffect, useRef, useState } from "react";
import {
  SafeAreaView, View, Text as RNText, TouchableOpacity, TextInput, ScrollView,
  StyleSheet, StatusBar, Alert, Animated, PanResponder, LayoutAnimation, Platform, UIManager
} from "react-native";
import * as Speech from "expo-speech";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import { useFonts } from "expo-font";
import { Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold } from "@expo-google-fonts/poppins";
import MetroMap from "./MetroMap";

type Screen = "home" | "destination" | "route" | "alerts" | "ticket" | "settings";

const Text = (props: React.ComponentProps<typeof RNText>) => {
  const flattened = StyleSheet.flatten(props.style);
  const weight = flattened?.fontWeight;
  const fontFamily = weight === "900" || weight === "800" || weight === "700"
    ? "Poppins_700Bold"
    : weight === "600"
      ? "Poppins_600SemiBold"
      : weight === "500"
        ? "Poppins_500Medium"
        : "Poppins_400Regular";
  return <RNText {...props} style={[{ fontFamily }, props.style]} />;
};
const BLUE = "#1F5FD0";
const INK = "#14213D";
const MUTED = "#64748B";
const stations = ["Uppal", "Nagole", "Stadium", "NGRI", "Habsiguda", "Tarnaka", "Mettuguda", "Secunderabad East", "Parade Ground", "Ameerpet"];
const destinationStations = [
  { name: "Ameerpet", line: "Interchange", color: "#202B3A", lines: ["Red", "Blue"] },
  { name: "Assembly", line: "Red", color: "#FF6668", lines: ["Red"] },
  { name: "Balanagar", line: "Red", color: "#FF6668", lines: ["Red"] },
  { name: "Begumpet", line: "Blue", color: "#4A9BFA", lines: ["Blue"] },
  { name: "Bharat Nagar", line: "Red", color: "#FF6668", lines: ["Red"] },
  { name: "Chaitanyapuri", line: "Red", color: "#FF6668", lines: ["Red"] },
  { name: "Chikkadpally", line: "Green", color: "#38BE80", lines: ["Green"] },
  { name: "Dilsukhnagar", line: "Red", color: "#FF6668", lines: ["Red"] },
  { name: "Durgam Cheruvu", line: "Blue", color: "#4A9BFA", lines: ["Blue"] },
  { name: "ESI Hospital", line: "Red", color: "#FF6668", lines: ["Red"] },
  { name: "Habsiguda", line: "Blue", color: "#4A9BFA", lines: ["Blue"] },
  { name: "Miyapur", line: "Red", color: "#FF6668", lines: ["Red"] },
  { name: "Nagole", line: "Blue", color: "#4A9BFA", lines: ["Blue"] },
  { name: "Parade Ground", line: "Interchange", color: "#202B3A", lines: ["Green", "Blue"] },
  { name: "Secunderabad East", line: "Blue", color: "#4A9BFA", lines: ["Blue"] },
  { name: "Uppal", line: "Blue", color: "#4A9BFA", lines: ["Blue"] },
];

export default function App() {
  const [fontsLoaded] = useFonts({ Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold });
  const [screen, setScreen] = useState<Screen>("home");
  const [language, setLanguage] = useState<"English" | "తెలుగు">("English");
  const [destination, setDestination] = useState("Ameerpet");
  const [search, setSearch] = useState("");
  const [stationLineFilter, setStationLineFilter] = useState<"All" | "Red" | "Green" | "Blue">("All");
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const [alerts, setAlerts] = useState({ voice: true, notification: true, vibration: true, alarm: false });
  const [timing, setTiming] = useState("5 min before");
  const [favorite, setFavorite] = useState(false);
  const [showStationInfo, setShowStationInfo] = useState(false);
  const [sheetExpanded, setSheetExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<"Metro" | "Plan">("Metro");
  const [fromStation, setFromStation] = useState("Miyapur");
  const [mapZoom, setMapZoom] = useState(1);
  const [mapCenter, setMapCenter] = useState(0);
  const [locationLoading, setLocationLoading] = useState(false);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationMessage, setLocationMessage] = useState("Finding your location…");
  const [showSplash, setShowSplash] = useState(true);
  const [showMetroLogo, setShowMetroLogo] = useState(false);
  const splashOpacity = useRef(new Animated.Value(1)).current;
  const arrowScale = useRef(new Animated.Value(0.35)).current;
  const arrowOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.55)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const routeStations = stations.slice(0, Math.max(2, stations.indexOf(destination) + 1));
  const journeyProgress = Math.round((progress / Math.max(1, routeStations.length - 1)) * 100);
  const estimatedFare = Math.max(10, (routeStations.length - 1) * 5);

  const isTe = language === "తెలుగు";
  const t = (en: string, te: string) => isTe ? te : en;

  const sheetPanResponder = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_evt, gesture) => Math.abs(gesture.dy) > 8,
    onPanResponderRelease: (_evt, gesture) => {
      if (gesture.dy > 35) setSheetExpanded(false);
      if (gesture.dy < -35) setSheetExpanded(true);
    },
  })).current;

  const toggleSheet = () => {
    if (Platform.OS !== "web" && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSheetExpanded(value => !value);
  };

  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;
    let mounted = true;

    const startLocation = async () => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== "granted") {
          if (mounted) setLocationMessage("Location permission is off");
          return;
        }
        const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (mounted) {
          setUserLocation({ latitude: current.coords.latitude, longitude: current.coords.longitude });
          setLocationMessage("Live location enabled");
        }
        subscription = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 5 },
          position => {
            if (mounted) setUserLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude });
          }
        );
      } catch {
        if (mounted) setLocationMessage("Unable to get location. Check GPS and browser permission.");
      }
    };

    startLocation();
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);

  const recenterToCurrentLocation = async () => {
    if (locationLoading) return;
    setLocationLoading(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setLocationMessage("Location permission is off");
        Alert.alert(
          "Location permission required",
          "Allow location access in your browser or device settings, then tap the location button again."
        );
        return;
      }

      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      setUserLocation({
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
      });
      setMapZoom(1.5);
      setMapCenter(value => value + 1);
      setLocationMessage("Showing your current location");

      // Keep the live watch running after a manual recenter.
      Haptics.selectionAsync().catch(() => {});
    } catch {
      setLocationMessage("Unable to get location");
      Alert.alert(
        "Location unavailable",
        "Turn on device location and check that this site/app has permission to use it."
      );
    } finally {
      setLocationLoading(false);
    }
  };

  useEffect(() => {
    Animated.parallel([
      Animated.spring(arrowScale, { toValue: 1, friction: 5, tension: 65, useNativeDriver: true }),
      Animated.timing(arrowOpacity, { toValue: 1, duration: 450, useNativeDriver: true }),
    ]).start();

    const logoTimer = setTimeout(() => {
      setShowMetroLogo(true);
      Animated.parallel([
        Animated.timing(arrowOpacity, { toValue: 0, duration: 250, useNativeDriver: true }),
        Animated.spring(logoScale, { toValue: 1, friction: 5, tension: 65, useNativeDriver: true }),
        Animated.timing(logoOpacity, { toValue: 1, duration: 450, useNativeDriver: true }),
      ]).start();
    }, 1150);

    const exitTimer = setTimeout(() => {
      Animated.timing(splashOpacity, {
        toValue: 0, duration: 650, useNativeDriver: true,
      }).start(() => setShowSplash(false));
    }, 2450);

    return () => {
      clearTimeout(logoTimer);
      clearTimeout(exitTimer);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setProgress(p => {
        if (p >= stations.length - 1) {
          setRunning(false);
          return stations.length - 1;
        }
        return p + 1;
      });
    }, 2200);
    return () => clearInterval(timer);
  }, [running]);

  const say = (message: string) => {
    Speech.speak(message, { language: isTe ? "te-IN" : "en-IN", rate: 0.9 });
  };

  const startRide = async () => {
    setProgress(0);
    setRunning(true);
    if (alerts.voice) say(isTe ? "మీ మెట్రో ప్రయాణం ప్రారంభమైంది" : "Your metro ride has started");
    if (alerts.vibration) await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert(t("Simulation started", "సిమ్యులేషన్ ప్రారంభమైంది"), t("The train marker will move through the sample route.", "రైలు గుర్తు నమూనా మార్గంలో కదులుతుంది."));
  };

  const demoAlert = async () => {
    if (alerts.voice) say(isTe ? "మీ గమ్యస్థానం దగ్గరలో ఉంది. దిగడానికి సిద్ధంగా ఉండండి." : "Your destination is approaching. Please get ready to exit.");
    if (alerts.vibration) await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(t("Destination alert", "గమ్యస్థాన హెచ్చరిక"), t("This is a prototype alert preview.", "ఇది ప్రోటోటైప్ హెచ్చరిక ప్రివ్యూ."));
  };

  const Header = ({ title }: { title: string }) => (
    <View style={styles.header}>
      <TouchableOpacity onPress={() => setScreen("home")}><Text style={styles.back}>‹</Text></TouchableOpacity>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={{ width: 28 }} />
    </View>
  );

  const Primary = ({ title, onPress }: { title: string; onPress: () => void }) => (
    <TouchableOpacity style={styles.primary} onPress={onPress}><Text style={styles.primaryText}>{title}</Text></TouchableOpacity>
  );

  const Toggle = ({ label, value, onPress, sub }: { label: string; value: boolean; onPress: () => void; sub: string }) => (
    <TouchableOpacity style={styles.toggleRow} onPress={onPress}>
      <View style={{ flex: 1 }}><Text style={styles.toggleTitle}>{label}</Text><Text style={styles.sub}>{sub}</Text></View>
      <View style={[styles.switch, value && styles.switchOn]}><View style={[styles.knob, value && styles.knobOn]} /></View>
    </TouchableOpacity>
  );

  if (!fontsLoaded) {
    return (
      <SafeAreaView style={[styles.safe, { alignItems: "center", justifyContent: "center" }]}>
        <StatusBar barStyle="dark-content" backgroundColor="#EFF5FF" />
        <View style={styles.fontLoadingMark}>
          <Text style={{ color: "#FFFFFF", fontSize: 34, fontWeight: "700" }}>M</Text>
        </View>
        <Text style={styles.fontLoadingTitle}>PROJECT METRO</Text>
        <Text style={styles.fontLoadingSub}>Preparing your journey…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={showSplash ? "#EFF5FF" : "#F4F7FB"} />
      {screen === "home" && (
        <View style={styles.homeRoot}>
          <View style={[styles.mapCanvas, !sheetExpanded && styles.mapCanvasExpanded]}>
            <MetroMap location={userLocation} zoom={mapZoom} recenterKey={mapCenter} />
            <TouchableOpacity style={styles.mapSettingsButton} onPress={() => setScreen("settings")}>
              <Text style={styles.mapSettingsIcon}>⚙</Text>
            </TouchableOpacity>
            <View style={styles.mapZoomControls}>
              <TouchableOpacity style={styles.mapZoomButton} onPress={() => setMapZoom(z => Math.min(3, +(z * 1.35).toFixed(2)))}>
                <Text style={styles.mapZoomText}>+</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.mapZoomButton} onPress={() => setMapZoom(z => Math.max(0.45, +(z / 1.35).toFixed(2)))}>
                <Text style={styles.mapZoomText}>−</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={[styles.locateButton, locationLoading && styles.locateButtonLoading]}
              onPress={recenterToCurrentLocation}
              accessibilityRole="button"
              accessibilityLabel="Show my current location on the map"
              disabled={locationLoading}
            >
              <Text style={styles.locateIcon}>{locationLoading ? "…" : "◎"}</Text>
            </TouchableOpacity>
            <Text style={styles.mapGoogle}>© OpenStreetMap contributors</Text>
          </View>
          <View style={[styles.homeSheet, !sheetExpanded && styles.homeSheetCollapsed]}>
            <View style={styles.sheetHandleArea} {...sheetPanResponder.panHandlers}>
              <TouchableOpacity onPress={toggleSheet} style={styles.sheetHandleTouch}>
                <View style={styles.sheetHandle} />
                <Text style={styles.sheetHint}>{sheetExpanded ? "Swipe down to expand map" : "Swipe up to view options"}</Text>
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetContent}>
              <TouchableOpacity style={styles.trackBanner} onPress={() => setScreen("destination")}>
                <Text style={styles.trackBannerIcon}>➤</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.trackBannerTitle}>Track your Metro ride</Text>
                  <Text style={styles.trackBannerSub}>Select destination station</Text>
                </View>
                <Text style={styles.trackBannerArrow}>›</Text>
              </TouchableOpacity>
              {sheetExpanded && (
                <>
              <View style={styles.runningRow}>
                <View style={styles.runningDot} />
                <Text style={styles.runningText}>Metro is running</Text>
                <Text style={styles.runningMeta}>Demo status</Text>
              </View>
              <View style={styles.nearbyHeading}>
                <View style={styles.redLineAccent} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.nearbyTitle}>{fromStation}</Text>
                  <Text style={styles.nearbySub}>Nearby · Timetable</Text>
                </View>
                <TouchableOpacity onPress={() => Alert.alert("Station details", `${fromStation}\nSample station information only.`)}>
                  <Text style={styles.moreLink}>Details</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.directionCard}>
                <Text style={styles.directionTitle}>Towards LB Nagar</Text>
                <View style={styles.timePillGreen}><Text style={styles.timePillTextGreen}>2 min</Text></View>
                <View style={styles.timePillBlue}><Text style={styles.timePillTextBlue}>8 min</Text></View>
              </View>
              <View style={styles.card}>
                <View style={styles.sectionHeadingRow}>
                  <Text style={styles.sectionTitle}>Routes & Fares</Text>
                  <TouchableOpacity onPress={() => { setFromStation(destination); setDestination(fromStation); }}>
                    <Text style={styles.swapIcon}>↕</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity style={styles.routeField} onPress={() => Alert.alert("Boarding station", "Current sample boarding station: " + fromStation)}>
                  <Text style={styles.routeFieldIcon}>◉</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.routeFieldLabel}>From</Text>
                    <Text style={styles.routeFieldValue}>{fromStation}</Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity style={styles.routeField} onPress={() => setScreen("destination")}>
                  <Text style={styles.routeFieldIcon}>♧</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.routeFieldLabel}>To</Text>
                    <Text style={styles.routeFieldValue}>{destination || "Select station"}</Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity style={styles.viewRouteButton} onPress={() => setScreen("route")}>
                  <Text style={styles.viewRouteIcon}>♧</Text>
                  <Text style={styles.viewRouteText}>View route</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.bookTicketRow} onPress={() => setScreen("ticket")}>
                  <Text style={styles.bookTicketIcon}>▣</Text>
                  <Text style={styles.bookTicketText}>Book a ticket</Text>
                  <Text style={styles.externalIcon}>↗</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={styles.planTripCard} onPress={() => { setActiveTab("Plan"); setScreen("route"); }}>
                <Text style={styles.tileIcon}>⇄</Text>
                <Text style={styles.tileTitle}>Plan a Trip</Text>
                <Text style={styles.tileSub}>Metro · Auto · Walk</Text>
              </TouchableOpacity>
              <View style={styles.featureGrid}>
                <TouchableOpacity style={styles.featureTile} onPress={() => Alert.alert("Train schedule", "Sample timetable: trains every 8 minutes. Live schedule is not connected.")}>
                  <Text style={styles.tileIcon}>▦</Text><Text style={styles.tileTitle}>Train Schedule</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.featureTile} onPress={() => Alert.alert("Metro map", "Metro network map preview will be available in a future prototype update.")}>
                  <Text style={styles.tileIcon}>◫</Text><Text style={styles.tileTitle}>Metro Map</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.featureTile} onPress={() => Alert.alert("First / Last Metro", "Sample service window: 6:00 AM – 11:00 PM. Verify with official Hyderabad Metro information.")}>
                  <Text style={styles.tileIcon}>◷</Text><Text style={styles.tileTitle}>First/Last Metro</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.featureTile} onPress={() => Alert.alert("Fares & Times", `Illustrative fare: ₹${estimatedFare}\nEstimated time: ${(routeStations.length - 1) * 3} min`)}>
                  <Text style={styles.tileIcon}>☷</Text><Text style={styles.tileTitle}>Fares & Times</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.featureTile} onPress={() => Alert.alert("Nearest stations", "Sample nearby stations: Miyapur, JNTU College and KPHB Colony. GPS is not connected.")}>
                  <Text style={styles.tileIcon}>⌖</Text><Text style={styles.tileTitle}>Nearest Stations</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.featureTile} onPress={() => setShowStationInfo(v => !v)}>
                  <Text style={styles.tileIcon}>ⓘ</Text><Text style={styles.tileTitle}>Station Info</Text>
                </TouchableOpacity>
              </View>
              {showStationInfo && <View style={styles.card}><Text style={styles.sectionTitle}>{fromStation}</Text><Text style={styles.sub}>Sample station details. Live facilities and service information are not connected.</Text></View>}
              <Text style={styles.prototype}>DEMO PROTOTYPE · MAP, TIMINGS AND FARES ARE ILLUSTRATIVE</Text>
                </>
              )}
            </ScrollView>
          </View>
          <View style={styles.bottomNav}>
            <TouchableOpacity style={[styles.bottomNavItem, activeTab === "Metro" && styles.bottomNavActive]} onPress={() => { setActiveTab("Metro"); setScreen("home"); }}>
              <Text style={[styles.bottomNavIcon, activeTab === "Metro" && styles.bottomNavSelected]}>▣</Text>
              <Text style={[styles.bottomNavLabel, activeTab === "Metro" && styles.bottomNavSelected]}>Metro</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.centerNavButton} onPress={() => { setSearch(""); setStationLineFilter("All"); setScreen("destination"); }}>
              <Text style={styles.centerNavIcon}>➤</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.bottomNavItem, activeTab === "Plan" && styles.bottomNavActive]} onPress={() => { setActiveTab("Plan"); setScreen("route"); }}>
              <Text style={[styles.bottomNavIcon, activeTab === "Plan" && styles.bottomNavSelected]}>⇄</Text>
              <Text style={[styles.bottomNavLabel, activeTab === "Plan" && styles.bottomNavSelected]}>Plan</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {screen === "destination" && (
        <View style={styles.destinationScreen}>
          <View style={styles.destinationTop}>
            <View style={styles.destinationRouteCard}>
              <View style={styles.destinationTimeline}>
                <View style={styles.destinationStartDot} />
                <View style={styles.destinationDottedLine} />
                <View style={styles.destinationEndDot} />
              </View>
              <View style={styles.destinationFields}>
                <View style={styles.destinationFromRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.destinationFromLabel}>From</Text>
                    <Text style={styles.destinationFromValue}>{fromStation}</Text>
                  </View>
                  <View style={styles.nearestBadge}>
                    <Text style={styles.nearestBadgeText}>● Nearest Station</Text>
                  </View>
                </View>
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search Destination Station"
                  placeholderTextColor="#A0A9B7"
                  style={styles.destinationSearch}
                  autoFocus={false}
                />
              </View>
            </View>
            <View style={styles.lineFilterRow}>
              {(["All", "Red", "Green", "Blue"] as const).map(line => (
                <TouchableOpacity
                  key={line}
                  style={[styles.lineFilter, stationLineFilter === line && styles.lineFilterActive]}
                  onPress={() => setStationLineFilter(line)}
                >
                  {line !== "All" && <View style={[styles.lineFilterDot, { backgroundColor: line === "Red" ? "#FF6668" : line === "Green" ? "#38BE80" : "#4A9BFA" }]} />}
                  <Text style={[styles.lineFilterText, stationLineFilter === line && styles.lineFilterTextActive]}>{line}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <ScrollView style={styles.destinationList} contentContainerStyle={{ paddingBottom: 18 }}>
            <Text style={styles.destinationListHeading}>All Stations</Text>
            {destinationStations
              .filter(station => station.name.toLowerCase().includes(search.toLowerCase()))
              .filter(station => stationLineFilter === "All" || station.lines.includes(stationLineFilter))
              .map((station) => (
                <TouchableOpacity
                  key={station.name}
                  style={styles.destinationStationRow}
                  onPress={() => {
                    setDestination(station.name);
                    setSearch("");
                    setScreen("route");
                  }}
                  activeOpacity={0.72}
                >
                  <View style={[styles.destinationStationLetter, { backgroundColor: station.color }]}>
                    <Text style={styles.destinationStationLetterText}>{station.name.charAt(0).toUpperCase()}</Text>
                  </View>
                  <Text style={styles.destinationStationName}>{station.name}</Text>
                  {station.line === "Interchange" && <Text style={styles.interchangeBadge}>Interchange</Text>}
                  {station.line === "Interchange" && <View style={styles.interchangeLineMark}><View style={{ flex: 1, backgroundColor: "#FF6668" }} /><View style={{ flex: 1, backgroundColor: "#4A9BFA" }} /></View>}
                  {station.name === destination && <Text style={styles.destinationSelected}>Selected</Text>}
                  <Text style={styles.chevron}>›</Text>
                </TouchableOpacity>
              ))}
            {destinationStations.filter(station => station.name.toLowerCase().includes(search.toLowerCase()) && (stationLineFilter === "All" || station.lines.includes(stationLineFilter))).length === 0 && (
              <Text style={styles.noStationsText}>No stations found. Try another name.</Text>
            )}
          </ScrollView>
          <View style={styles.destinationBottomNav}>
            <TouchableOpacity style={styles.destinationNavSide} onPress={() => { setScreen("home"); setSearch(""); }}>
              <Text style={styles.destinationNavSideIcon}>▣</Text>
              <Text style={styles.destinationNavSideLabel}>Metro</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.destinationCancelButton}
              onPress={() => { setScreen("home"); setSearch(""); }}
              accessibilityRole="button"
              accessibilityLabel="Cancel station selection"
            >
              <Text style={styles.destinationCancelIcon}>×</Text>
              <Text style={styles.destinationCancelLabel}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.destinationNavSide} onPress={() => { setScreen("route"); setActiveTab("Plan"); }}>
              <Text style={styles.destinationNavSideIcon}>⇄</Text>
              <Text style={styles.destinationNavSideLabel}>Plan</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {screen === "settings" && (
        <View style={styles.settingsScreen}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.settingsContent}>
            <View style={styles.settingsHeader}>
              <TouchableOpacity onPress={() => setScreen("home")} style={styles.settingsBack}>
                <Text style={styles.settingsBackText}>‹</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.profileBlock}>
              <View style={styles.avatar}><Text style={styles.avatarText}>M</Text></View>
              <View>
                <Text style={styles.profileName}>MetroTracker  ✎</Text>
                <View style={styles.guestBadge}><Text style={styles.guestBadgeText}>◎  Guest Rider</Text></View>
              </View>
            </View>

            <View style={styles.loginBanner}>
              <Text style={styles.loginIcon}>⇥</Text>
              <Text style={styles.loginText}>Login to sync your rides and settings</Text>
              <Text style={styles.settingsChevron}>›</Text>
            </View>

            <Text style={styles.settingsSectionLabel}>RECENT TRIPS</Text>
            <View style={styles.settingsCard}>
              <View style={styles.emptyTripsRow}>
                <Text style={styles.emptyTripsIcon}>▣</Text>
                <Text style={styles.emptyTripsText}>No rides yet — track your next metro journey</Text>
              </View>
            </View>

            <Text style={styles.settingsSectionLabel}>PREFERENCES</Text>
            <View style={styles.settingsCard}>
              <View style={styles.settingsRow}>
                <Text style={styles.settingsRowIcon}>文</Text>
                <Text style={styles.settingsRowTitle}>Select App Language</Text>
                <Text style={styles.settingsValue}>English  ›</Text>
              </View>
              <View style={styles.settingsToggleRow}>
                <Text style={styles.settingsRowIcon}>☾</Text><Text style={styles.settingsRowTitle}>Dark Mode</Text>
                <View style={styles.settingsSwitch}><View style={styles.settingsSwitchKnob}/></View>
              </View>
              <View style={styles.settingsToggleRow}>
                <Text style={styles.settingsRowIcon}>♟</Text><View style={styles.settingsTextWrap}><Text style={styles.settingsRowTitle}>Notification Alert</Text><Text style={styles.settingsRowSubtitle}>Get notified about service updates and alerts</Text></View>
                <View style={[styles.settingsSwitch, styles.settingsSwitchOn]}><View style={[styles.settingsSwitchKnob, styles.settingsSwitchKnobOn]}/></View>
              </View>
              <View style={styles.settingsToggleRow}>
                <Text style={styles.settingsRowIcon}>☎</Text><View style={styles.settingsTextWrap}><Text style={styles.settingsRowTitle}>Call Reminder</Text><Text style={styles.settingsRowSubtitle}>Receive a call reminder before your stop arrives</Text></View>
                <View style={styles.settingsSwitch}><View style={styles.settingsSwitchKnob}/></View>
              </View>
              <View style={[styles.settingsToggleRow, styles.noBorder]}>
                <Text style={styles.settingsRowIcon}>●</Text><View style={styles.settingsTextWrap}><Text style={styles.settingsRowTitle}>Arrival Alerts</Text><Text style={styles.settingsRowSubtitle}>Get alerted when you're approaching your destination</Text></View>
                <View style={[styles.settingsSwitch, styles.settingsSwitchOn]}><View style={[styles.settingsSwitchKnob, styles.settingsSwitchKnobOn]}/></View>
              </View>
            </View>

            <Text style={styles.settingsSectionLabel}>PERMISSIONS</Text>
            <View style={styles.settingsCard}>
              <View style={styles.permissionRow}><Text style={styles.settingsRowIcon}>●</Text><Text style={styles.settingsRowTitle}>Location Access</Text><View style={styles.permissionStatus}><Text style={styles.permissionStatusText}>✓</Text></View></View>
              <View style={[styles.permissionRow, styles.noBorder]}><Text style={styles.settingsRowIcon}>♟</Text><Text style={styles.settingsRowTitle}>Notification Access</Text><View style={styles.permissionStatus}><Text style={styles.permissionStatusText}>✓</Text></View></View>
            </View>

            <Text style={styles.settingsSectionLabel}>SUPPORT</Text>
            <View style={styles.settingsCard}>
              <View style={styles.supportRow}><Text style={styles.settingsRowIcon}>★</Text><Text style={styles.settingsRowTitle}>Rate Us</Text><Text style={styles.settingsChevron}>›</Text></View>
              <View style={styles.supportRow}><Text style={styles.settingsRowIcon}>▤</Text><Text style={styles.settingsRowTitle}>Feedback</Text><Text style={styles.settingsChevron}>›</Text></View>
              <View style={[styles.supportRow, styles.noBorder]}><Text style={styles.settingsRowIcon}>➦</Text><Text style={styles.settingsRowTitle}>Share App</Text><Text style={styles.settingsChevron}>›</Text></View>
            </View>

            <View style={styles.updateCard}><View style={styles.updateIconBox}><Text style={styles.updateIcon}>⟳</Text></View><Text style={styles.settingsRowTitle}>Check for Updates</Text><Text style={styles.settingsChevron}>›</Text></View>
            <Text style={styles.appVersion}>v2.0.11</Text>
            <Text style={styles.prototype}>VISUAL MOCKUP ONLY · SETTINGS ARE NOT CONNECTED</Text>
          </ScrollView>
        </View>
      )}

      {screen === "route" && (
        <ScrollView contentContainerStyle={styles.page}><Header title={t("Your metro route", "మీ మెట్రో మార్గం")} />
          <View style={styles.routeSummary}><Text style={styles.fieldLabel}>RED LINE • SAMPLE ROUTE</Text><Text style={styles.routeTitle}>Uppal → {destination}</Text><Text style={styles.sub}>{t("Route preview • Estimated details are illustrative", "మార్గం ప్రివ్యూ • వివరాలు నమూనా మాత్రమే")}</Text>
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${journeyProgress}%` }]} /></View><Text style={styles.progressText}>{journeyProgress}% {t("journey simulated", "ప్రయాణం సిమ్యులేట్ చేయబడింది")}</Text>
          </View>
          <View style={styles.tripStats}><View><Text style={styles.statValue}>{routeStations.length - 1}</Text><Text style={styles.statLabel}>STOPS</Text></View><View><Text style={styles.statValue}>₹{estimatedFare}</Text><Text style={styles.statLabel}>SAMPLE FARE</Text></View><View><Text style={styles.statValue}>{(routeStations.length - 1) * 3} min</Text><Text style={styles.statLabel}>EST. TIME</Text></View></View>
          <View style={styles.card}>
            {routeStations.map((s, i, arr) => (
              <View style={styles.routeRow} key={s}>
                <View style={styles.timeline}><View style={[styles.routeDot, i <= progress && styles.routeDotActive]} />{i !== arr.length - 1 && <View style={styles.routeLine}/>}</View>
                <View style={{ flex: 1, paddingBottom: 19 }}><Text style={[styles.stationName, i === progress && { color: BLUE, fontWeight: "800" }]}>{s}</Text>{i === progress && <Text style={styles.currentTag}>{t("TRAIN POSITION (SIMULATED)", "రైలు స్థానం (సిమ్యులేటెడ్)")}</Text>}</View>
                {i === progress && <Text style={styles.now}>NOW</Text>}
              </View>
            ))}
          </View>
          <View style={styles.buttonRow}><TouchableOpacity style={styles.primaryHalf} onPress={startRide}><Text style={styles.primaryText}>{running ? t("Restart ride", "మళ్లీ ప్రారంభించు") : t("Start simulation", "సిమ్యులేషన్ ప్రారంభించు")}</Text></TouchableOpacity><TouchableOpacity style={styles.secondaryHalf} onPress={() => setRunning(v => !v)}><Text style={styles.outlineText}>{running ? t("Pause", "ఆపు") : t("Resume", "కొనసాగించు")}</Text></TouchableOpacity></View>
          <View style={styles.buttonRow}><TouchableOpacity style={styles.secondaryHalf} onPress={() => { setProgress(p => Math.max(0, p - 1)); setRunning(false); }}><Text style={styles.outlineText}>‹ Previous stop</Text></TouchableOpacity><TouchableOpacity style={styles.secondaryHalf} onPress={() => { setProgress(p => Math.min(routeStations.length - 1, p + 1)); setRunning(false); }}><Text style={styles.outlineText}>Next stop ›</Text></TouchableOpacity></View>
          <View style={styles.buttonRow}><TouchableOpacity style={styles.secondaryHalf} onPress={demoAlert}><Text style={styles.outlineText}>{t("Test alert", "హెచ్చరిక పరీక్ష")}</Text></TouchableOpacity><TouchableOpacity style={styles.secondaryHalf} onPress={() => setShowStationInfo(v => !v)}><Text style={styles.outlineText}>{t("Station details", "స్టేషన్ వివరాలు")}</Text></TouchableOpacity></View>
          {showStationInfo && <View style={styles.card}><Text style={styles.sectionTitle}>{routeStations[progress] || "Uppal"}</Text><Text style={styles.sub}>Current simulated stop • Hyderabad Metro sample route. Platform, interchange and live service details are not connected in this prototype.</Text></View>}
          <Text style={styles.prototype}>MOVEMENT, FARE AND ARRIVAL ARE SIMULATED</Text>
        </ScrollView>
      )}

      {screen === "alerts" && (
        <ScrollView contentContainerStyle={styles.page}><Header title={t("Alert settings", "హెచ్చరిక సెట్టింగ్‌లు")} />
          <Text style={styles.sectionTitle}>{t("Choose how we alert you", "మీకు ఎలా హెచ్చరించాలో ఎంచుకోండి")}</Text>
          <View style={styles.card}>
            <Toggle label={t("Voice alert", "వాయిస్ హెచ్చరిక")} sub={t("Spoken destination reminder", "మాట్లాడే గమ్యస్థాన రిమైండర్")} value={alerts.voice} onPress={() => setAlerts(a => ({...a, voice: !a.voice}))}/>
            <Toggle label={t("Notification", "నోటిఫికేషన్")} sub={t("Visual alert preview", "విజువల్ హెచ్చరిక ప్రివ్యూ")} value={alerts.notification} onPress={() => setAlerts(a => ({...a, notification: !a.notification}))}/>
            <Toggle label={t("Vibration", "వైబ్రేషన్")} sub={t("Vibrate on destination alert", "గమ్యస్థాన హెచ్చరికకు వైబ్రేట్")} value={alerts.vibration} onPress={() => setAlerts(a => ({...a, vibration: !a.vibration}))}/>
            <Toggle label={t("Loud alarm", "లౌడ్ అలారం")} sub={t("Optional alarm-style sound preview", "ఐచ్ఛిక అలారం సౌండ్ ప్రివ్యూ")} value={alerts.alarm} onPress={() => setAlerts(a => ({...a, alarm: !a.alarm}))}/>
          </View>
          <Text style={styles.sectionTitle}>{t("Alert timing", "హెచ్చరిక సమయం")}</Text>
          <View style={styles.card}>{["5 min before", "500 m before", "On arrival"].map(v => <TouchableOpacity key={v} onPress={() => setTiming(v)} style={styles.choiceRow}><Text style={styles.stationName}>{t(v, v === "5 min before" ? "5 నిమిషాల ముందు" : v === "500 m before" ? "500 మీటర్ల ముందు" : "చేరుకున్నప్పుడు")}</Text><View style={[styles.radio, timing === v && styles.radioSelected]}/></TouchableOpacity>)}</View>
          <Primary title={t("Save preferences", "ప్రాధాన్యతలను సేవ్ చేయండి")} onPress={() => { Alert.alert(t("Saved", "సేవ్ చేయబడింది"), t("Preferences are saved for this demo session.", "ఈ డెమో సెషన్ కోసం ప్రాధాన్యతలు సేవ్ చేయబడ్డాయి.")); setScreen("home"); }} />
        </ScrollView>
      )}

      {screen === "ticket" && (
        <View style={styles.page}><Header title={t("Scan metro ticket", "మెట్రో టికెట్ స్కాన్")} />
          <View style={styles.ticketCard}><Text style={styles.sectionTitle}>{t("Ticket scanner", "టికెట్ స్కానర్")}</Text><Text style={styles.sub}>{t("Align your ticket QR code within the frame", "మీ టికెట్ QR కోడ్‌ను ఫ్రేమ్‌లో ఉంచండి")}</Text>
            <View style={styles.scanFrame}><View style={styles.cornerTL}/><View style={styles.cornerTR}/><View style={styles.cornerBL}/><View style={styles.cornerBR}/><Text style={{fontSize:48,color:"#A9C8F4"}}>▦</Text></View>
            <Text style={styles.prototype}>VISUAL MOCKUP ONLY • SCANNING DISABLED</Text>
          </View>
        </View>
      )}
      {showSplash && (
        <Animated.View
          pointerEvents="auto"
          style={{
            ...StyleSheet.absoluteFillObject,
            zIndex: 9999,
            elevation: 9999,
            backgroundColor: "#EFF5FF",
            alignItems: "center",
            justifyContent: "center",
            opacity: splashOpacity,
          }}
        >
          <View style={{ width: 190, height: 190, alignItems: "center", justifyContent: "center" }}>
            <Animated.Text
              style={{
                position: "absolute",
                fontSize: 94,
                lineHeight: 112,
                color: BLUE,
                fontWeight: "900",
                opacity: arrowOpacity,
                transform: [{ scale: arrowScale }, { rotate: "-35deg" }],
              }}
            >
              ➤
            </Animated.Text>
            {showMetroLogo && (
              <Animated.View
                style={{
                  width: 118,
                  height: 118,
                  borderRadius: 59,
                  backgroundColor: BLUE,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: logoOpacity,
                  transform: [{ scale: logoScale }],
                  shadowColor: BLUE,
                  shadowOpacity: 0.25,
                  shadowRadius: 18,
                  shadowOffset: { width: 0, height: 8 },
                  elevation: 9,
                }}
              >
                <Text style={{ fontSize: 54 }}>🚇</Text>
              </Animated.View>
            )}
          </View>
          <Text style={{ marginTop: 22, color: INK, fontSize: 21, fontWeight: "900", letterSpacing: 2 }}>PROJECT METRO</Text>
          <Text style={{ marginTop: 7, color: MUTED, fontSize: 11, letterSpacing: 1.2 }}>YOUR JOURNEY, MADE EASIER</Text>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

// Design tokens
const BG = "#F3F6FB";
const SURFACE = "#FFFFFF";
const BORDER = "#E6ECF5";
const SUBTLE = "#7B8798";
const TINT = "#EAF1FD";
const SUCCESS = "#0B9B5A";

const SHADOW = { shadowColor: INK, shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 };
const GLOW = { shadowColor: BLUE, shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 7 }, elevation: 6 };
const CARD = { backgroundColor: SURFACE, borderRadius: 20, borderWidth: 1, borderColor: BORDER, ...SHADOW };
const COLUMN = { width: "100%" as const, maxWidth: 560, alignSelf: "center" as const };
const DIVIDER = { borderBottomWidth: 1, borderBottomColor: BORDER };
const ROW = { flexDirection: "row" as const, alignItems: "center" as const };
const CENTER = { alignItems: "center" as const, justifyContent: "center" as const };

const styles = StyleSheet.create({
  // Shared
  safe: { flex: 1, backgroundColor: BG },
  page: { ...COLUMN, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 36, flexGrow: 1 },
  card: { ...CARD, padding: 18, marginBottom: 14 },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: INK, marginBottom: 12 },
  sectionHeadingRow: { ...ROW, justifyContent: "space-between" },
  sub: { fontSize: 12, lineHeight: 18, color: MUTED, marginTop: 4 },
  fieldLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 1, color: BLUE, marginBottom: 6 },
  stationName: { fontSize: 14, fontWeight: "600", color: INK },
  chevron: { marginLeft: "auto", fontSize: 22, color: "#A8B4C6" },
  prototype: { textAlign: "center", fontSize: 9, lineHeight: 14, letterSpacing: 1, color: SUBTLE, fontWeight: "600", marginTop: 16 },
  noBorder: { borderBottomWidth: 0 },

  // Font loading
  fontLoadingMark: { ...CENTER, ...GLOW, width: 72, height: 72, borderRadius: 22, backgroundColor: BLUE },
  fontLoadingTitle: { fontSize: 17, fontWeight: "700", letterSpacing: 1.5, color: INK, marginTop: 18 },
  fontLoadingSub: { fontSize: 12, color: MUTED, marginTop: 6 },

  // Header and buttons
  header: { ...ROW, justifyContent: "space-between", marginBottom: 20 },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: BORDER, backgroundColor: SURFACE, overflow: "hidden", textAlign: "center", fontSize: 28, lineHeight: 36, color: INK },
  headerTitle: { fontSize: 18, fontWeight: "700", color: INK },
  primary: { ...GLOW, backgroundColor: BLUE, borderRadius: 16, padding: 16, alignItems: "center", marginTop: 6 },
  primaryText: { color: SURFACE, fontSize: 14, fontWeight: "700", textAlign: "center" },
  buttonRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  primaryHalf: { ...CENTER, ...GLOW, flex: 1, backgroundColor: BLUE, borderRadius: 16, padding: 15 },
  secondaryHalf: { ...CENTER, flex: 1, backgroundColor: SURFACE, borderWidth: 1, borderColor: "#CBDAF1", borderRadius: 16, padding: 14 },
  outlineText: { color: BLUE, fontWeight: "700", fontSize: 13, textAlign: "center" },

  // Home: map
  homeRoot: { flex: 1, backgroundColor: BG, overflow: "hidden" },
  mapCanvas: { height: 260, backgroundColor: "#E7ECF2", overflow: "hidden", position: "relative", zIndex: 1 },
  mapCanvasExpanded: { flex: 1, minHeight: 300 },
  mapSettingsButton: { ...CENTER, ...SHADOW, position: "absolute", right: 16, top: 20, width: 50, height: 50, borderRadius: 25, backgroundColor: SURFACE, elevation: 4 },
  mapSettingsIcon: { fontSize: 25, color: INK },
  mapZoomControls: { ...SHADOW, position: "absolute", right: 18, top: 84, backgroundColor: SURFACE, borderRadius: 15, overflow: "hidden", elevation: 4 },
  mapZoomButton: { ...CENTER, ...DIVIDER, width: 46, height: 44 },
  mapZoomText: { fontSize: 24, color: BLUE, fontWeight: "500" },
  locateButton: { ...CENTER, ...SHADOW, position: "absolute", right: 16, bottom: 18, width: 50, height: 50, borderRadius: 25, backgroundColor: SURFACE, elevation: 4 },
  locateButtonLoading: { opacity: 0.65 },
  locateIcon: { fontSize: 28, color: BLUE },
  mapGoogle: { position: "absolute", left: 10, bottom: 10, color: "#475569", fontSize: 10, fontWeight: "500", backgroundColor: "rgba(255,255,255,0.85)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: "hidden" },

  // Home: bottom sheet
  homeSheet: { flex: 1, minHeight: 0, marginTop: -1, backgroundColor: BG, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: 0, elevation: 8 },
  homeSheetCollapsed: { flex: 0, maxHeight: 160, minHeight: 145, marginTop: -28 },
  sheetHandleArea: { ...CENTER, height: 36, zIndex: 2 },
  sheetHandleTouch: { ...CENTER, width: "100%", height: 36 },
  sheetHandle: { width: 44, height: 5, borderRadius: 3, backgroundColor: "#CBD5E1" },
  sheetHint: { position: "absolute", right: 18, fontSize: 9, color: SUBTLE },
  sheetContent: { ...COLUMN, paddingHorizontal: 18, paddingBottom: 22 },

  trackBanner: { ...ROW, ...GLOW, backgroundColor: BLUE, borderRadius: 22, paddingHorizontal: 20, paddingVertical: 18, marginBottom: 18 },
  trackBannerIcon: { fontSize: 28, color: SURFACE, marginRight: 16 },
  trackBannerTitle: { fontSize: 17, fontWeight: "700", color: SURFACE },
  trackBannerSub: { fontSize: 12, color: "#DCE8FC", marginTop: 2 },
  trackBannerArrow: { fontSize: 30, color: "#DCE8FC", marginLeft: 10 },

  runningRow: { ...ROW, marginHorizontal: 6, marginBottom: 18 },
  runningDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#22C55E", marginRight: 9 },
  runningText: { fontSize: 13, color: "#475569", fontWeight: "600" },
  runningMeta: { marginLeft: "auto", fontSize: 10, color: SUBTLE },
  nearbyHeading: { ...ROW, marginBottom: 14 },
  redLineAccent: { width: 5, height: 40, borderRadius: 3, backgroundColor: "#E5484D", marginRight: 12 },
  nearbyTitle: { fontSize: 21, fontWeight: "700", color: INK },
  nearbySub: { fontSize: 12, color: SUBTLE, marginTop: 1 },
  moreLink: { fontSize: 12, color: BLUE, fontWeight: "700", backgroundColor: TINT, paddingHorizontal: 13, paddingVertical: 7, borderRadius: 14, overflow: "hidden" },

  directionCard: { ...CARD, ...ROW, padding: 16, marginBottom: 14 },
  directionTitle: { fontSize: 14, fontWeight: "600", color: INK, flex: 1 },
  timePillGreen: { backgroundColor: "#E3F6EC", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, marginLeft: 7 },
  timePillBlue: { backgroundColor: TINT, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, marginLeft: 7 },
  timePillTextGreen: { color: "#15803D", fontWeight: "700", fontSize: 13 },
  timePillTextBlue: { color: BLUE, fontWeight: "700", fontSize: 13 },

  swapIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: TINT, overflow: "hidden", textAlign: "center", lineHeight: 36, fontSize: 20, color: BLUE, fontWeight: "700", marginBottom: 6 },
  routeField: { ...ROW, ...DIVIDER, paddingVertical: 12 },
  routeFieldIcon: { width: 40, fontSize: 22, color: BLUE },
  routeFieldLabel: { fontSize: 11, color: SUBTLE, marginBottom: 1 },
  routeFieldValue: { fontSize: 16, fontWeight: "600", color: INK },
  viewRouteButton: { ...ROW, justifyContent: "center", backgroundColor: BLUE, borderRadius: 16, padding: 15, marginTop: 16, marginBottom: 16 },
  viewRouteIcon: { fontSize: 18, color: SURFACE, marginRight: 10 },
  viewRouteText: { fontSize: 15, fontWeight: "700", color: SURFACE },
  bookTicketRow: { ...ROW, borderTopWidth: 1, borderTopColor: BORDER, marginHorizontal: -18, paddingHorizontal: 18, paddingTop: 16 },
  bookTicketIcon: { fontSize: 23, color: BLUE, marginRight: 16 },
  bookTicketText: { fontSize: 15, fontWeight: "600", color: INK, flex: 1 },
  externalIcon: { fontSize: 22, color: SUBTLE },

  planTripCard: { ...CARD, padding: 18, marginBottom: 12 },
  featureGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  featureTile: { ...CARD, width: "48.3%", minHeight: 112, padding: 16, marginBottom: 12, justifyContent: "center" },
  tileIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: TINT, overflow: "hidden", textAlign: "center", lineHeight: 44, fontSize: 22, color: BLUE, marginBottom: 10 },
  tileTitle: { fontSize: 14, fontWeight: "600", color: INK },
  tileSub: { fontSize: 12, color: SUBTLE, marginTop: 2 },

  // Home: bottom navigation
  bottomNav: { ...ROW, height: 82, backgroundColor: SURFACE, borderTopWidth: 1, borderTopColor: BORDER, justifyContent: "space-around", paddingHorizontal: 22, zIndex: 3 },
  bottomNavItem: { ...CENTER, width: 95, height: 58, borderRadius: 18 },
  bottomNavActive: { backgroundColor: TINT },
  bottomNavIcon: { fontSize: 22, color: SUBTLE },
  bottomNavLabel: { fontSize: 11, color: SUBTLE, fontWeight: "600" },
  bottomNavSelected: { color: BLUE, fontWeight: "700" },
  centerNavButton: { ...CENTER, ...GLOW, width: 64, height: 64, borderRadius: 32, backgroundColor: BLUE, borderWidth: 4, borderColor: "#DCE8FC", marginTop: -28 },
  centerNavIcon: { fontSize: 26, color: SURFACE, fontWeight: "700", transform: [{ rotate: "-45deg" }], marginLeft: 2 },

  // Destination picker
  destinationScreen: { flex: 1, backgroundColor: BG },
  destinationTop: { ...DIVIDER, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 14, backgroundColor: SURFACE },
  destinationRouteCard: { ...CARD, ...COLUMN, minHeight: 142, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 14, flexDirection: "row" },
  destinationTimeline: { width: 36, alignItems: "center", paddingTop: 20, paddingBottom: 20 },
  destinationStartDot: { width: 15, height: 15, borderRadius: 8, backgroundColor: SUCCESS, borderWidth: 3, borderColor: "#CDEEDC" },
  destinationDottedLine: { width: 3, flex: 1, borderStyle: "dotted", borderLeftWidth: 3, borderColor: "#CBD5E1", marginVertical: 5 },
  destinationEndDot: { width: 15, height: 15, borderRadius: 8, backgroundColor: "#E5484D", borderWidth: 3, borderColor: "#FAD4D5" },
  destinationFields: { flex: 1, justifyContent: "space-between" },
  destinationFromRow: { ...ROW, ...DIVIDER, minHeight: 62 },
  destinationFromLabel: { fontSize: 11, color: SUBTLE },
  destinationFromValue: { fontSize: 18, fontWeight: "700", color: INK },
  nearestBadge: { backgroundColor: "#E3F6EC", borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 },
  nearestBadgeText: { fontSize: 10, color: SUCCESS, fontWeight: "700" },
  destinationSearch: { height: 54, fontSize: 16, fontFamily: "Poppins_500Medium", color: INK, paddingHorizontal: 0 },
  lineFilterRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 14 },
  lineFilter: { ...ROW, justifyContent: "center", paddingHorizontal: 15, paddingVertical: 9, borderRadius: 22, backgroundColor: "#F1F5F9", borderWidth: 1, borderColor: "transparent", minWidth: 72 },
  lineFilterActive: { backgroundColor: TINT, borderColor: BLUE },
  lineFilterDot: { width: 9, height: 9, borderRadius: 5, marginRight: 7 },
  lineFilterText: { fontSize: 13, color: MUTED, fontWeight: "600" },
  lineFilterTextActive: { color: BLUE },
  destinationList: { ...COLUMN, flex: 1, paddingHorizontal: 18 },
  destinationListHeading: { fontSize: 12, fontWeight: "700", letterSpacing: 0.6, color: SUBTLE, marginTop: 18, marginBottom: 10 },
  destinationStationRow: { ...CARD, ...ROW, minHeight: 68, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 8 },
  destinationStationLetter: { ...CENTER, width: 42, height: 42, borderRadius: 14, marginRight: 14 },
  destinationStationLetterText: { fontSize: 17, color: SURFACE, fontWeight: "700" },
  destinationStationName: { fontSize: 15, color: INK, fontWeight: "600", flex: 1 },
  interchangeBadge: { fontSize: 10, color: MUTED, backgroundColor: "#F1F5F9", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: "hidden", marginRight: 7, fontWeight: "600" },
  interchangeLineMark: { width: 28, height: 10, borderRadius: 5, overflow: "hidden", flexDirection: "row", marginRight: 8 },
  destinationSelected: { fontSize: 11, color: SUCCESS, fontWeight: "700", marginRight: 8 },
  noStationsText: { fontSize: 14, color: MUTED, textAlign: "center", padding: 24 },
  destinationBottomNav: { ...ROW, height: 94, backgroundColor: SURFACE, borderTopWidth: 1, borderTopColor: BORDER, justifyContent: "space-around", paddingHorizontal: 18, paddingTop: 4 },
  destinationNavSide: { ...CENTER, width: 80 },
  destinationNavSideIcon: { fontSize: 23, color: SUBTLE },
  destinationNavSideLabel: { fontSize: 11, color: SUBTLE, fontWeight: "600" },
  destinationCancelButton: { ...CENTER, ...GLOW, width: 76, height: 76, borderRadius: 38, backgroundColor: BLUE, borderWidth: 4, borderColor: "#DCE8FC", marginTop: -32 },
  destinationCancelIcon: { fontSize: 36, color: SURFACE, lineHeight: 42 },
  destinationCancelLabel: { fontSize: 11, color: BLUE, fontWeight: "700", position: "absolute", bottom: -23 },

  // Route
  routeSummary: { backgroundColor: TINT, borderWidth: 1, borderColor: "#D3E2FA", padding: 18, borderRadius: 22, marginBottom: 14 },
  routeTitle: { fontSize: 21, fontWeight: "700", color: INK, marginBottom: 2 },
  progressTrack: { height: 8, backgroundColor: "#D3E2FA", borderRadius: 4, overflow: "hidden", marginTop: 14 },
  progressFill: { height: 8, backgroundColor: BLUE, borderRadius: 4 },
  progressText: { fontSize: 10, color: BLUE, fontWeight: "700", marginTop: 6, textAlign: "right" },
  tripStats: { ...CARD, ...ROW, padding: 16, marginBottom: 14, justifyContent: "space-around" },
  statValue: { fontSize: 17, fontWeight: "700", color: INK, textAlign: "center" },
  statLabel: { fontSize: 9, color: SUBTLE, fontWeight: "600", letterSpacing: 0.8, marginTop: 3, textAlign: "center" },
  routeRow: { flexDirection: "row", minHeight: 50 },
  timeline: { width: 28, alignItems: "center" },
  routeDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: "#BFCBDD", backgroundColor: SURFACE, zIndex: 1, marginTop: 3 },
  routeDotActive: { backgroundColor: SURFACE, borderColor: BLUE },
  routeLine: { width: 3, flex: 1, backgroundColor: "#DCE5F2", marginVertical: 2 },
  currentTag: { fontSize: 9, color: BLUE, fontWeight: "700", marginTop: 2, letterSpacing: 0.6 },
  now: { alignSelf: "flex-start", fontSize: 9, color: SURFACE, backgroundColor: BLUE, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: "hidden", fontWeight: "700" },

  // Alerts
  toggleRow: { ...ROW, ...DIVIDER, paddingVertical: 14 },
  toggleTitle: { fontSize: 14, fontWeight: "600", color: INK },
  switch: { width: 46, height: 27, borderRadius: 14, backgroundColor: "#CBD5E1", padding: 3, justifyContent: "center" },
  switchOn: { backgroundColor: BLUE },
  knob: { width: 21, height: 21, borderRadius: 11, backgroundColor: SURFACE },
  knobOn: { alignSelf: "flex-end" },
  choiceRow: { ...ROW, ...DIVIDER, justifyContent: "space-between", paddingVertical: 14 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: "#BFCBDD" },
  radioSelected: { borderWidth: 6, borderColor: BLUE, backgroundColor: SURFACE },

  // Ticket
  ticketCard: { ...CARD, padding: 22, borderRadius: 24, alignItems: "center", marginTop: 12 },
  scanFrame: { ...CENTER, width: 220, height: 220, borderRadius: 18, marginTop: 26, marginBottom: 14, backgroundColor: "#F5F8FE" },
  cornerTL: { position: "absolute", top: 0, left: 0, width: 36, height: 36, borderTopWidth: 4, borderLeftWidth: 4, borderColor: BLUE, borderTopLeftRadius: 18 },
  cornerTR: { position: "absolute", top: 0, right: 0, width: 36, height: 36, borderTopWidth: 4, borderRightWidth: 4, borderColor: BLUE, borderTopRightRadius: 18 },
  cornerBL: { position: "absolute", bottom: 0, left: 0, width: 36, height: 36, borderBottomWidth: 4, borderLeftWidth: 4, borderColor: BLUE, borderBottomLeftRadius: 18 },
  cornerBR: { position: "absolute", bottom: 0, right: 0, width: 36, height: 36, borderBottomWidth: 4, borderRightWidth: 4, borderColor: BLUE, borderBottomRightRadius: 18 },

  // Settings
  settingsScreen: { flex: 1, backgroundColor: BG },
  settingsContent: { ...COLUMN, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 34 },
  settingsHeader: { height: 52, justifyContent: "center", marginBottom: 14 },
  settingsBack: { ...CENTER, width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: BORDER, backgroundColor: SURFACE },
  settingsBackText: { fontSize: 28, color: INK, lineHeight: 34 },
  profileBlock: { ...ROW, marginBottom: 22 },
  avatar: { ...CENTER, width: 68, height: 68, borderRadius: 34, backgroundColor: TINT, borderWidth: 3, borderColor: SURFACE, marginRight: 16 },
  avatarText: { fontSize: 30, fontWeight: "700", color: BLUE },
  profileName: { fontSize: 20, fontWeight: "700", color: INK },
  guestBadge: { alignSelf: "flex-start", backgroundColor: "#FDF1DF", paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14, marginTop: 5 },
  guestBadgeText: { fontSize: 11, fontWeight: "600", color: "#B45F06" },
  loginBanner: { ...ROW, minHeight: 68, borderRadius: 20, borderWidth: 1, borderColor: "#C7DAF8", backgroundColor: TINT, paddingHorizontal: 18, marginBottom: 8 },
  loginIcon: { fontSize: 23, color: BLUE, marginRight: 14 },
  loginText: { fontSize: 13, fontWeight: "600", color: BLUE, flex: 1 },
  settingsChevron: { fontSize: 24, color: "#A8B4C6", marginLeft: 10 },
  settingsSectionLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 1.2, color: SUBTLE, marginTop: 20, marginBottom: 10 },
  settingsCard: { ...CARD, paddingHorizontal: 16 },
  emptyTripsRow: { ...ROW, minHeight: 84, justifyContent: "center" },
  emptyTripsIcon: { fontSize: 22, color: SUBTLE, marginRight: 14 },
  emptyTripsText: { fontSize: 13, color: SUBTLE, flex: 1 },
  settingsRow: { ...ROW, ...DIVIDER, minHeight: 68 },
  settingsRowIcon: { width: 42, fontSize: 20, color: BLUE, fontWeight: "700" },
  settingsRowTitle: { fontSize: 14, fontWeight: "600", color: INK, flex: 1 },
  settingsValue: { fontSize: 13, color: SUBTLE },
  settingsToggleRow: { ...ROW, ...DIVIDER, minHeight: 72, paddingVertical: 12 },
  settingsTextWrap: { flex: 1, paddingRight: 10 },
  settingsRowSubtitle: { fontSize: 11, color: SUBTLE, lineHeight: 16, marginTop: 3 },
  settingsSwitch: { width: 46, height: 27, borderRadius: 14, backgroundColor: "#CBD5E1", padding: 3, justifyContent: "center" },
  settingsSwitchOn: { backgroundColor: BLUE },
  settingsSwitchKnob: { width: 21, height: 21, borderRadius: 11, backgroundColor: SURFACE },
  settingsSwitchKnobOn: { alignSelf: "flex-end" },
  permissionRow: { ...ROW, ...DIVIDER, minHeight: 66 },
  permissionStatus: { ...CENTER, width: 26, height: 26, borderRadius: 13, backgroundColor: SUCCESS },
  permissionStatusText: { fontSize: 15, color: SURFACE, fontWeight: "700" },
  supportRow: { ...ROW, ...DIVIDER, minHeight: 64 },
  updateCard: { ...CARD, ...ROW, minHeight: 76, paddingHorizontal: 16, marginTop: 20 },
  updateIconBox: { ...CENTER, width: 44, height: 44, borderRadius: 14, backgroundColor: TINT, marginRight: 14 },
  updateIcon: { fontSize: 24, color: BLUE },
  appVersion: { fontSize: 12, color: SUBTLE, textAlign: "center", marginTop: 32, marginBottom: 4 },
});
