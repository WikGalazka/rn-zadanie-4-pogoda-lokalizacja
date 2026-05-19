import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View
} from "react-native";
import * as Location from "expo-location";
import { StatusBar } from "expo-status-bar";

const forecastBaseUrl = "https://api.open-meteo.com/v1/forecast";

export default function App() {
  const [permissionStatus, setPermissionStatus] = useState("checking");
  const [location, setLocation] = useState(null);
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");

  const hourlyForecast = useMemo(() => {
    if (!weather?.hourly?.time) return [];

    const now = Date.now();
    const hourly = weather.hourly.time.map((time, index) => ({
      id: `${time}-${index}`,
      time,
      temperature: weather.hourly.temperature_2m?.[index],
      precipitationProbability: weather.hourly.precipitation_probability?.[index],
      precipitation: weather.hourly.precipitation?.[index]
    }));

    const future = hourly.filter((item) => new Date(item.time).getTime() >= now - 60 * 60 * 1000);
    return future.slice(0, 24);
  }, [weather]);

  const loadWeatherForCurrentLocation = async ({ silent = false } = {}) => {
    try {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");

      const permission = await Location.requestForegroundPermissionsAsync();
      setPermissionStatus(permission.status);

      if (permission.status !== "granted") {
        setError("Odmowiono dostepu do lokalizacji. Aplikacja potrzebuje GPS, aby pobrac pogode dla aktualnego miejsca.");
        return;
      }

      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced
      });

      const { latitude, longitude } = currentLocation.coords;
      setLocation({
        latitude,
        longitude,
        accuracy: currentLocation.coords.accuracy
      });

      const url = buildForecastUrl(latitude, longitude);
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Blad API pogodowego: ${response.status}`);
      }

      const data = await response.json();

      if (!data.current || !data.hourly) {
        throw new Error("API nie zwrocilo kompletnych danych pogodowych.");
      }

      setWeather(data);
      setLastUpdated(new Date().toLocaleString("pl-PL"));
    } catch (requestError) {
      setError(requestError.message || "Nie udalo sie pobrac lokalizacji albo pogody.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadWeatherForCurrentLocation();
  }, []);

  const current = weather?.current;
  const currentUnits = weather?.current_units || {};
  const hourlyUnits = weather?.hourly_units || {};
  const permissionDenied = permissionStatus === "denied";

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <FlatList
        data={hourlyForecast}
        keyExtractor={(item) => item.id}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              <Text style={styles.kicker}>Zadanie 4.1</Text>
              <Text style={styles.title}>Pogoda tu i teraz</Text>
              <Text style={styles.subtitle}>Autor: Wiktor Gałązka</Text>
              <Text style={styles.description}>
                Aplikacja pobiera lokalizacje GPS telefonu, wysyla wspolrzedne do Open-Meteo i pokazuje aktualna pogode oraz prognoze godzinowa.
              </Text>
            </View>

            {loading ? (
              <View style={styles.loadingPanel}>
                <ActivityIndicator color="#126c73" />
                <Text style={styles.loadingText}>Pobieranie lokalizacji i pogody...</Text>
              </View>
            ) : null}

            {error ? (
              <View style={[styles.messagePanel, styles.errorPanel]}>
                <Text style={styles.errorTitle}>
                  {permissionDenied ? "Brak zgody na lokalizacje" : "Wystapil problem"}
                </Text>
                <Text style={styles.errorText}>{error}</Text>
                <Pressable
                  onPress={() => loadWeatherForCurrentLocation()}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryButtonText}>Sprobuj ponownie</Text>
                </Pressable>
              </View>
            ) : null}

            {current && location ? (
              <>
                <View style={styles.locationCard}>
                  <Text style={styles.cardLabel}>Lokalizacja z urzadzenia</Text>
                  <Text style={styles.locationText}>
                    {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
                  </Text>
                  <Text style={styles.mutedText}>
                    Dokladnosc GPS: {formatValue(location.accuracy, "m")}
                  </Text>
                </View>

                <View style={styles.currentGrid}>
                  <MetricCard
                    label="Temperatura"
                    value={formatValue(current.temperature_2m, currentUnits.temperature_2m)}
                    accent
                  />
                  <MetricCard
                    label="Wiatr"
                    value={formatValue(current.wind_speed_10m, currentUnits.wind_speed_10m)}
                  />
                  <MetricCard
                    label="Opad"
                    value={formatValue(current.precipitation, currentUnits.precipitation)}
                  />
                </View>

                <View style={styles.summaryCard}>
                  <Text style={styles.cardLabel}>Interpretacja</Text>
                  <Text style={styles.summaryText}>
                    {buildWeatherSummary(current)}
                  </Text>
                  <Text style={styles.mutedText}>
                    Ostatnia aktualizacja: {lastUpdated || "brak"}
                  </Text>
                  <Pressable
                    onPress={() => loadWeatherForCurrentLocation({ silent: true })}
                    disabled={refreshing}
                    style={[styles.refreshButton, refreshing && styles.buttonDisabled]}
                  >
                    <Text style={styles.refreshButtonText}>
                      {refreshing ? "Odswiezanie..." : "Odswiez recznie"}
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.sectionTitle}>Prognoza godzinowa 24h</Text>
              </>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !loading && !error ? (
            <View style={styles.emptyPanel}>
              <Text style={styles.emptyTitle}>Brak prognozy</Text>
              <Text style={styles.emptyText}>
                API nie zwrocilo rekordow godzinowych dla tej lokalizacji.
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <HourlyCard
            item={item}
            temperatureUnit={hourlyUnits.temperature_2m}
            probabilityUnit={hourlyUnits.precipitation_probability}
            precipitationUnit={hourlyUnits.precipitation}
          />
        )}
        contentContainerStyle={styles.listContent}
      />
    </SafeAreaView>
  );
}

function buildForecastUrl(latitude, longitude) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,wind_speed_10m,precipitation",
    hourly: "temperature_2m,precipitation_probability,precipitation",
    forecast_days: "2",
    timezone: "auto"
  });

  return `${forecastBaseUrl}?${params.toString()}`;
}

function buildWeatherSummary(current) {
  const temperature = current.temperature_2m;
  const wind = current.wind_speed_10m;
  const precipitation = current.precipitation;

  if (precipitation > 0) {
    return `Pada lub niedawno padalo: ${precipitation} mm opadu. Wez kurtke przeciwdeszczowa.`;
  }

  if (wind >= 30) {
    return `Wiatr jest wyrazny (${wind} km/h), wiec odczuwalna temperatura moze byc nizsza.`;
  }

  if (temperature >= 22) {
    return `Jest cieplo (${temperature}°C). To dobry moment na krotki spacer.`;
  }

  return `Warunki sa spokojne: ${temperature}°C, wiatr ${wind} km/h i bez istotnego opadu.`;
}

function formatValue(value, unit) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "brak danych";
  }

  if (!unit) {
    return String(value);
  }

  const rounded = typeof value === "number" ? Math.round(value * 10) / 10 : value;
  return `${rounded} ${unit}`;
}

function formatHour(time) {
  return new Intl.DateTimeFormat("pl-PL", {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(time));
}

function MetricCard({ label, value, accent = false }) {
  return (
    <View style={[styles.metricCard, accent && styles.metricCardAccent]}>
      <Text style={[styles.metricLabel, accent && styles.metricLabelAccent]}>{label}</Text>
      <Text style={[styles.metricValue, accent && styles.metricValueAccent]}>{value}</Text>
    </View>
  );
}

function HourlyCard({ item, temperatureUnit, probabilityUnit, precipitationUnit }) {
  return (
    <View style={styles.hourlyCard}>
      <View style={styles.hourlyMain}>
        <Text style={styles.hourlyTime}>{formatHour(item.time)}</Text>
        <Text style={styles.hourlyTemp}>
          {formatValue(item.temperature, temperatureUnit)}
        </Text>
      </View>
      <View style={styles.hourlyDetails}>
        <Text style={styles.hourlyMeta}>
          Szansa opadu: {formatValue(item.precipitationProbability, probabilityUnit)}
        </Text>
        <Text style={styles.hourlyMeta}>
          Opad: {formatValue(item.precipitation, precipitationUnit)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f4f7fb"
  },
  listContent: {
    padding: 16,
    paddingTop: 44,
    paddingBottom: 28
  },
  header: {
    marginBottom: 16
  },
  kicker: {
    color: "#126c73",
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  title: {
    marginTop: 4,
    color: "#162033",
    fontSize: 30,
    fontWeight: "800"
  },
  subtitle: {
    marginTop: 6,
    color: "#344054",
    fontSize: 15,
    fontWeight: "800"
  },
  description: {
    marginTop: 8,
    color: "#667085",
    fontSize: 15,
    lineHeight: 21
  },
  loadingPanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 16,
    borderWidth: 1,
    borderColor: "#d7deea",
    borderRadius: 8,
    backgroundColor: "#ffffff",
    marginBottom: 14
  },
  loadingText: {
    color: "#667085",
    fontSize: 14,
    fontWeight: "700"
  },
  messagePanel: {
    padding: 16,
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 14
  },
  errorPanel: {
    borderColor: "#b42318",
    backgroundColor: "#fff1f0"
  },
  errorTitle: {
    color: "#b42318",
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 6
  },
  errorText: {
    color: "#7a271a",
    fontSize: 14,
    lineHeight: 20
  },
  retryButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    borderRadius: 8,
    backgroundColor: "#b42318",
    marginTop: 12
  },
  retryButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800"
  },
  locationCard: {
    padding: 16,
    borderWidth: 1,
    borderColor: "#d7deea",
    borderRadius: 8,
    backgroundColor: "#ffffff",
    marginBottom: 14
  },
  cardLabel: {
    color: "#667085",
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
    marginBottom: 6
  },
  locationText: {
    color: "#162033",
    fontSize: 21,
    fontWeight: "800"
  },
  mutedText: {
    color: "#667085",
    marginTop: 7,
    fontSize: 13,
    lineHeight: 18
  },
  currentGrid: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14
  },
  metricCard: {
    flex: 1,
    minHeight: 86,
    padding: 12,
    borderWidth: 1,
    borderColor: "#d7deea",
    borderRadius: 8,
    backgroundColor: "#ffffff",
    justifyContent: "center"
  },
  metricCardAccent: {
    backgroundColor: "#126c73",
    borderColor: "#126c73"
  },
  metricLabel: {
    color: "#667085",
    fontSize: 12,
    fontWeight: "800"
  },
  metricLabelAccent: {
    color: "#dff5f2"
  },
  metricValue: {
    color: "#162033",
    marginTop: 8,
    fontSize: 18,
    fontWeight: "900"
  },
  metricValueAccent: {
    color: "#ffffff"
  },
  summaryCard: {
    padding: 16,
    borderWidth: 1,
    borderColor: "#d7deea",
    borderRadius: 8,
    backgroundColor: "#ffffff",
    marginBottom: 16
  },
  summaryText: {
    color: "#162033",
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "700"
  },
  refreshButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 46,
    borderRadius: 8,
    backgroundColor: "#126c73",
    marginTop: 14
  },
  buttonDisabled: {
    backgroundColor: "#98a2b3"
  },
  refreshButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800"
  },
  sectionTitle: {
    color: "#162033",
    fontSize: 20,
    fontWeight: "900",
    marginBottom: 12
  },
  separator: {
    height: 10
  },
  hourlyCard: {
    padding: 14,
    borderWidth: 1,
    borderColor: "#d7deea",
    borderRadius: 8,
    backgroundColor: "#ffffff"
  },
  hourlyMain: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12
  },
  hourlyTime: {
    color: "#162033",
    fontSize: 16,
    fontWeight: "800"
  },
  hourlyTemp: {
    color: "#126c73",
    fontSize: 17,
    fontWeight: "900"
  },
  hourlyDetails: {
    marginTop: 8
  },
  hourlyMeta: {
    color: "#667085",
    fontSize: 13,
    lineHeight: 19
  },
  emptyPanel: {
    alignItems: "center",
    padding: 20,
    borderWidth: 1,
    borderColor: "#d7deea",
    borderRadius: 8,
    backgroundColor: "#ffffff"
  },
  emptyTitle: {
    color: "#162033",
    fontSize: 17,
    fontWeight: "800"
  },
  emptyText: {
    color: "#667085",
    marginTop: 6,
    fontSize: 14,
    textAlign: "center"
  }
});
