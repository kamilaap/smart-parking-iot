#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <PubSubClient.h>

// ===== KONFIGURASI WI-FI, API & MQTT =====
const char* WIFI_SSID   = "naruto cakep banget jir";
const char* WIFI_PASS   = "pacarakuitu";
const char* SERVER_URL  = "https://smart-parking-iot-eight.vercel.app/api/update_slot";
const char* API_KEY     = "parkir4slot_2026_abc";

const char* MQTT_BROKER = "broker.emqx.io";
const int   MQTT_PORT   = 1883;
const char* MQTT_TOPIC  = "siparkir/kelompok4/status";

// ===== KONFIGURASI SENSOR & THRESHOLD =====
const float THRESHOLD_CM = 15.0;

const char* SLOT_NAMES[4] = {"P1", "P2", "P3", "P4"};
const int TRIG_PINS[4]    = {5, 17, 16, 4};
const int ECHO_PINS[4]    = {18, 19, 23, 34};
const int LED_MERAH[4]    = {13, 14, 26, 33};
const int LED_HIJAU[4]    = {12, 27, 25, 32};

String lastStatus[4] = {"", "", "", ""};
float  lastDist[4]   = {99.9, 99.9, 99.9, 99.9};
unsigned long lastSendMs = 0;

LiquidCrystal_I2C lcd(0x27, 16, 2);

WiFiClient mqttNetClient;
PubSubClient mqttClient(mqttNetClient);

float readDistanceCm(int trigPin, int echoPin) {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  long duration = pulseIn(echoPin, HIGH, 30000);
  if (duration == 0) return 99.9;
  return duration * 0.0343 / 2.0;
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  Serial.print("Menghubungkan ke Wi-Fi");
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  unsigned long startAttempt = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startAttempt < 10000) {
    delay(300);
    Serial.print(".");
  }
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("Wi-Fi terhubung! IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("Gagal terhubung ke Wi-Fi, lanjut mode lokal.");
  }
}

void connectMQTT() {
  if (mqttClient.connected() || WiFi.status() != WL_CONNECTED) return;
  String clientId = "ESP32-SiParkir-" + String(random(1000, 9999));
  if (mqttClient.connect(clientId.c_str())) {
    Serial.println("MQTT terhubung ke broker.emqx.io");
  }
}

// Kirim 4 slot sekaligus dalam 1 request JSON sesuai format update_slot.js
void sendAllSlotsHTTPS() {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClientSecure client;
  client.setInsecure();

  HTTPClient http;
  if (http.begin(client, SERVER_URL)) {
    http.setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36");
    http.addHeader("Accept", "application/json");
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-API-Key", API_KEY);

    String payload = "{\"threshold_cm\":" + String(THRESHOLD_CM, 1) + ",\"slots\":[";
    for (int i = 0; i < 4; i++) {
      if (i > 0) payload += ",";
      payload += "{\"slot_code\":\"" + String(SLOT_NAMES[i]) +
                 "\",\"distance_cm\":" + String(lastDist[i], 1) + "}";
    }
    payload += "]}";

    int httpCode = http.POST(payload);
    Serial.printf("HTTP %d -> %s\n", httpCode, http.getString().c_str());
    http.end();
  }
}

void publishMQTT(const char* slot, const char* status, float distanceCm) {
  connectMQTT();
  if (!mqttClient.connected()) return;

  String payload = "{\"slot_code\":\"" + String(slot) +
                   "\",\"status\":\"" + String(status) +
                   "\",\"distance_cm\":" + String(distanceCm, 1) + "}";
  mqttClient.publish(MQTT_TOPIC, payload.c_str());
}

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("SiParkir 4 Slot");
  lcd.setCursor(0, 1);
  lcd.print("Memulai sistem..");

  for (int i = 0; i < 4; i++) {
    pinMode(TRIG_PINS[i], OUTPUT);
    pinMode(ECHO_PINS[i], INPUT);
    pinMode(LED_MERAH[i], OUTPUT);
    pinMode(LED_HIJAU[i], OUTPUT);
  }

  connectWiFi();
  mqttClient.setServer(MQTT_BROKER, MQTT_PORT);
  delay(1000);
  lcd.clear();
}

void loop() {
  connectWiFi();
  mqttClient.loop();

  int kosong = 0;
  int terisi = 0;
  String line2 = "";
  bool statusChanged = false;

  for (int i = 0; i < 4; i++) {
    float dist = readDistanceCm(TRIG_PINS[i], ECHO_PINS[i]);
    lastDist[i] = dist;
    const char* status = (dist <= THRESHOLD_CM) ? "TERISI" : "KOSONG";

    if (strcmp(status, "TERISI") == 0) {
      terisi++;
      digitalWrite(LED_MERAH[i], HIGH);
      digitalWrite(LED_HIJAU[i], LOW);
      line2 += String(SLOT_NAMES[i]) + ":I ";
    } else {
      kosong++;
      digitalWrite(LED_MERAH[i], LOW);
      digitalWrite(LED_HIJAU[i], HIGH);
      line2 += String(SLOT_NAMES[i]) + ":K ";
    }

    if (lastStatus[i] != String(status)) {
      lastStatus[i] = String(status);
      statusChanged = true;
      Serial.printf("[%s] %.1f cm -> %s\n", SLOT_NAMES[i], dist, status);
      publishMQTT(SLOT_NAMES[i], status, dist);
    }

    delay(80);
  }

  // Kirim HTTPS jika ada perubahan ATAU setiap 10 detik (heartbeat agar esp32_online = true)
  if (statusChanged || (millis() - lastSendMs >= 10000)) {
    lastSendMs = millis();
    sendAllSlotsHTTPS();
  }

  lcd.setCursor(0, 0);
  lcd.printf("Kosong:%d Isi:%d  ", kosong, terisi);
  lcd.setCursor(0, 1);
  lcd.print(line2);

  delay(500);
}