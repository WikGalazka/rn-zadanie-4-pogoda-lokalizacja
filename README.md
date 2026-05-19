# Zadanie 4.1 - Pogoda tu i teraz

Miniaplikacja Expo/React Native pobiera lokalizacje telefonu i pokazuje aktualna pogode oraz prognoze godzinowa dla najblizszych 24 godzin.

Autor: Wiktor Gałązka.

## Cel aplikacji

Celem aplikacji jest szybkie sprawdzenie warunkow pogodowych dla miejsca, w ktorym aktualnie znajduje sie uzytkownik. Scenariusz odpowiada cwiczeniu 4.1: pogoda "tu i teraz" na podstawie lokalizacji telefonu.

## Dane z urzadzenia

Aplikacja korzysta z lokalizacji GPS telefonu przez `expo-location`.

Przeplyw:

1. Aplikacja prosi o uprawnienie foreground location.
2. Po uzyskaniu zgody pobiera wspolrzedne przez `Location.getCurrentPositionAsync()`.
3. Wspolrzedne `latitude` i `longitude` sa uzywane do zbudowania zapytania pogodowego.

Gdy uzytkownik odmowi zgody, aplikacja pokazuje osobny komunikat i przycisk ponowienia.

## Biblioteki i API

- `expo-location` - dostep do lokalizacji urzadzenia.
- `fetch` - pobieranie danych HTTP.
- Open-Meteo Forecast API - publiczne API pogodowe bez klucza.
- `FlatList` - lista prognozy godzinowej.
- `ActivityIndicator` - stan ladowania.

Endpoint:

```text
https://api.open-meteo.com/v1/forecast
```

Wykorzystane parametry:

- `current=temperature_2m,wind_speed_10m,precipitation`
- `hourly=temperature_2m,precipitation_probability,precipitation`
- `forecast_days=2`
- `timezone=auto`

## Przeplyw danych

1. Start aplikacji uruchamia `loadWeatherForCurrentLocation()`.
2. Funkcja prosi o zgode na lokalizacje.
3. Po otrzymaniu zgody pobiera aktualne wspolrzedne GPS.
4. Aplikacja wysyla zapytanie do Open-Meteo z tymi wspolrzednymi.
5. Odpowiedz JSON jest walidowana pod katem obecnosci `current` i `hourly`.
6. Dane aktualne trafiaja do kart z temperatura, wiatrem i opadem.
7. Dane godzinowe sa mapowane do rekordow i wyswietlane jako 24 najblizsze wpisy.
8. Uzytkownik moze recznie odswiezyc lokalizacje i pogode.

## Obsluga bledow

Aplikacja obsluguje:

- odmowe uprawnien lokalizacji,
- blad pobierania lokalizacji,
- bledna odpowiedz HTTP z API,
- brak kompletnych danych pogodowych,
- pusty wynik prognozy godzinowej.

## Ograniczenia i problemy

- Dokladnosc zalezy od urzadzenia, GPS, sieci oraz ustawien systemowych.
- Na emulatorze trzeba wlaczyc symulowana lokalizacje.
- Open-Meteo moze zwrocic niepelne dane dla nietypowych lokalizacji.
- Aplikacja nie zapisuje trwale ostatniego wyniku po restarcie; rozszerzeniem jest reczne odswiezanie.
- `getCurrentPositionAsync()` moze trwac kilka sekund przy slabych warunkach GPS.

## Uruchomienie

```bash
npm install
npm start
```

## Zrodla

- Expo Location SDK: https://docs.expo.dev/versions/v54.0.0/sdk/location/
- Open-Meteo Forecast API: https://open-meteo.com/en/docs
