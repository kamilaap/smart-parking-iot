// #include <WiFi.h>
// #include <WiFiClientSecure.h>
// #include <HTTPClient.h>
// #include <Wire.h>
// #include <LiquidCrystal_I2C.h>

// const char* WIFI_SSID  = "NAMA_WIFI_KAMU";
// const char* WIFI_PASS  = "PASSWORD_WIFI_KAMU";
// const char* SERVER_URL = "https://NAMA-PROJECT-KAMU.vercel.app/api/update_slot";
// const char* API_KEY    = "d41d8cd98f00b204e9800998ecf8427e";

// float THRESHOLD_CM = 15.0;

// const unsigned long SEND_INTERVAL_MS = 3000;
// const unsigned long LCD_PAGE_MS    = 2000;
// const unsigned long WIFI_RETRY_MS  = 5000;

// const int NUM_SLOTS = 4;
// const char* SLOT_NAMES[NUM_SLOTS] = {"P1", "P2", "P3", "P4"};

// const int TRIG_PINS[NUM_SLOTS] = {5, 17, 16, 4};
// const int ECHO_PINS[NUM_SLOTS] = {18, 19, 23, 34};

// const int LED_RED_PINS[NUM_SLOTS]   = {13, 14, 26, 33};
// const int LED_GREEN_PINS[NUM_SLOTS] = {12, 27, 25, 32};

// LiquidCrystal_I2C lcd(0x27, 16, 2);

// float distancesCm[NUM_SLOTS] = {25.0, 25.0, 25.0, 25.0};
// bool isOccupied[NUM_SLOTS]   = {false, false, false, false};
// bool lastOccupied[NUM_SLOTS] = {false, false, false, false};

// unsigned long lastSendTime = 0;
// unsigned long lastLcdSwitch = 0;
// unsigned long lastWifiAttempt = 0;
// int lcdPage = 0;

// float readUltrasonicCm(int trigPin, int echoPin) {
//   digitalWrite(trigPin, LOW);
//   delayMicroseconds(3);
//   digitalWrite(trigPin, HIGH);
//   delayMicroseconds(10);
//   digitalWrite(trigPin, LOW);

//   long duration = pulseIn(echoPin, HIGH, 25000UL);
//   if (duration <= 0) return -1.0;

//   float cm = (duration * 0.0343f) / 2.0f;
//   if (cm < 2.0f || cm > 400.0f) return -1.0;
//   return cm;
// }

// void applySlotOutputs(int idx) {
//   if (distancesCm[idx] < 0.0f) return;

//   isOccupied[idx] = (distancesCm[idx] <= THRESHOLD_CM);
//   digitalWrite(LED_RED_PINS[idx], isOccupied[idx] ? HIGH : LOW);
//   digitalWrite(LED_GREEN_PINS[idx], isOccupied[idx] ? LOW : HIGH);
// }

// void updateLcd() {
//   int emptyCount = 0;
//   int occupiedCount = 0;
//   for (int i = 0; i < NUM_SLOTS; i++) {
//     if (isOccupied[i]) occupiedCount++;
//     else emptyCount++;
//   }

//   if (millis() - lastLcdSwitch >= LCD_PAGE_MS) {
//     lastLcdSwitch = millis();
//     lcdPage = (lcdPage == 0) ? 1 : 0;
//   }

//   char line1[17];
//   char line2[17];
//   snprintf(line1, sizeof(line1), "Kosong:%d Isi:%d ", emptyCount, occupiedCount);

//   if (lcdPage == 0) {
//     snprintf(line2, sizeof(line2), "P1:%c   P2:%c     ", isOccupied[0] ? 'X' : 'O', isOccupied[1] ? 'X' : 'O');
//   } else {
//     snprintf(line2, sizeof(line2), "P3:%c   P4:%c     ", isOccupied[2] ? 'X' : 'O', isOccupied[3] ? 'X' : 'O');
//   }

//   lcd.setCursor(0, 0);
//   lcd.print(line1);
//   lcd.setCursor(0, 1);
//   lcd.print(line2);
// }

// void ensureWiFi() {
//   if (WiFi.status() == WL_CONNECTED) return;
//   if (millis() - lastWifiAttempt >= WIFI_RETRY_MS) {
//     lastWifiAttempt = millis();
//     WiFi.begin(WIFI_SSID, WIFI_PASS);
//   }
// }

// void sendTelemetryToBackend() {
//   if (WiFi.status() != WL_CONNECTED) return;

//   WiFiClientSecure client;
//   client.setInsecure();

//   HTTPClient http;
//   http.setTimeout(6000);
//   http.begin(client, SERVER_URL);
//   http.addHeader("Content-Type", "application/json");

//   String payload = "{";
//   payload += "\"api_key\":\"" + String(API_KEY) + "\",";
//   payload += "\"threshold_cm\":" + String(THRESHOLD_CM, 1) + ",";
//   payload += "\"slots\":[";

//   for (int i = 0; i < NUM_SLOTS; i++) {
//     payload += "{";
//     payload += "\"slot_code\":\"" + String(SLOT_NAMES[i]) + "\",";
//     if (distancesCm[i] >= 0.0f) {
//       payload += "\"distance_cm\":" + String(distancesCm[i], 2);
//     } else {
//       payload += "\"distance_cm\":null";
//     }
//     payload += "}";
//     if (i < NUM_SLOTS - 1) payload += ",";
//   }
//   payload += "]}";

//   int httpCode = http.POST(payload);
//   if (httpCode > 0) {
//     Serial.printf("HTTP %d -> %s\n", httpCode, http.getString().c_str());
//   } else {
//     Serial.printf("Gagal kirim HTTP: %s\n", http.errorToString(httpCode).c_str());
//   }
//   http.end();
// }

// void setup() {
//   Serial.begin(115200);
//   for (int i = 0; i < NUM_SLOTS; i++) {
//     pinMode(TRIG_PINS[i], OUTPUT);
//     pinMode(ECHO_PINS[i], INPUT);
//     digitalWrite(TRIG_PINS[i], LOW);

//     pinMode(LED_RED_PINS[i], OUTPUT);
//     pinMode(LED_GREEN_PINS[i], OUTPUT);
//     digitalWrite(LED_RED_PINS[i], LOW);
//     digitalWrite(LED_GREEN_PINS[i], HIGH);
//   }

//   Wire.begin(21, 22);
//   lcd.init();
//   lcd.backlight();
//   lcd.setCursor(0, 0);
//   lcd.print("SMART PARKING 4S");
//   lcd.setCursor(0, 1);
//   lcd.print("Menyiapkan...");

//   WiFi.mode(WIFI_STA);
//   WiFi.begin(WIFI_SSID, WIFI_PASS);
//   lastWifiAttempt = millis();
//   delay(1000);
// }

// void loop() {
//   ensureWiFi();

//   bool statusChanged = false;
//   for (int i = 0; i < NUM_SLOTS; i++) {
//     float d = readUltrasonicCm(TRIG_PINS[i], ECHO_PINS[i]);
//     if (d >= 0.0f) distancesCm[i] = d;
//     applySlotOutputs(i);

//     if (isOccupied[i] != lastOccupied[i]) {
//       statusChanged = true;
//       lastOccupied[i] = isOccupied[i];
//     }
//     delay(35);
//   }

//   updateLcd();

//   if (statusChanged || (millis() - lastSendTime >= SEND_INTERVAL_MS)) {
//     lastSendTime = millis();
//     sendTelemetryToBackend();
//   }
// }