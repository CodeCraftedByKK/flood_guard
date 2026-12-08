# 💧 FloodGuard

**IoT-Based Flood Detection, Real-Time Monitoring, and Early Warning System**

GLA University, Mathura, U.P. · Department of Computer Engg. & Application (CSED) · December 2026

> An interactive 10-page web presentation and live hardware dashboard for our B.Tech CSE (1st year) IoT project. It reads water-level data from an Arduino over USB and shows it as a tank meter, LED/buzzer indicators, a trend chart and a serial monitor.

---

## 📌 About the project

Waterlogging in urban drains and low-lying roads is usually noticed late. Drains are checked by people only now and then, and an isolated alarm warns only those standing next to it. **FloodGuard** measures the water level continuously, warns on the spot with LEDs and a buzzer, and reports to a web dashboard.

### How we measure the water level

We use an **ultrasonic distance sensor** (HC-SR04 or a waterproof variant), but we do not use it as a radar or to detect objects. Our goal is to **measure the water surface level inside a box (container/tank)**:

1. The sensor is mounted **at the top of the box, facing straight down** at the water surface.
2. It sends an ultrasonic pulse and times the echo, which gives the **distance from the sensor to the water surface**.
3. The less distance there is to the water, the higher the water level is.

```
Water Level = Reference Distance − Measured Distance
Level %     = (Water Level ÷ Reference Distance) × 100
```

The **reference distance** is the distance from the sensor to the empty bottom of the box. It is measured once during calibration.

> The setup is designed for a **small closed container on a bench**. It is not meant for open rivers or real flood sites.

---

## 🚦 Four-tier risk classification

| Water level | Tier | LED | Buzzer |
|---|---|---|---|
| Below 30% | **Normal** | 🟢 Green ON | OFF |
| 30% to below 60% | **Caution** | 🟠 Amber ON | OFF |
| 60% to below 80% | **High** | 🟠 Amber ON | Intermittent |
| 80% or above | **Critical** | 🔴 Red ON | Continuous |

A **hysteresis margin (2%)** stops the tier from flickering when the water level sits near a boundary.

---

## ✨ Features

- **10-page presentation** with a portal-style transition, sticky stacking cards and keyboard, scroll and swipe navigation
- **Live hardware dashboard (Page 8)** using the **Web Serial API**, so no extra software is needed
- Water **tank meter**, **LED and buzzer indicators**, and a real-time **Chart.js** trend graph
- **On-screen serial monitor** with a built-in diagnostics display (Bytes RX, invalid line count, hints for common problems)
- **Manual slider and presets** (Normal, Caution, High, Critical) plus auto-sweep, so the demo works without hardware
- Smooth switching between **Live USB data** and **simulation**
- **Ripple and splash filtering** demo (median filter and outlier rejection)
- Fault handling and validation pages (hysteresis, alert cooldown, invalid-sensor handling)

---

## 🧰 Tech stack

| Layer | Technology |
|---|---|
| Sensor | HC-SR04 ultrasonic sensor (or waterproof variant) |
| Microcontroller | Arduino (USB bench prototype) / ESP32 (Wi-Fi telemetry, future) |
| Alerts | Green, Amber and Red LEDs plus a buzzer |
| Firmware | C/C++ (Arduino framework) |
| Frontend | HTML5, CSS3, vanilla JavaScript |
| Charts | [Chart.js](https://www.chartjs.org/) |
| USB link | Web Serial API (Chrome / Edge) |

---

## 📁 Project structure

```
iot_project/
├── index.html     # structure of all 10 pages and the dashboard
├── style.css      # theme, layout, portal transitions, sticky cards, responsive rules
├── script.js      # navigation, demos, simulator, Chart.js, Web Serial
└── images/        # your photos (see below)
    ├── waterlogged-street.jpg
    ├── blocked-drain.jpg
    ├── manual-check.jpg
    └── team-photo.jpg
```

If a photo is missing, a labelled placeholder is shown instead.

---

## 🚀 Run it locally

The page must be opened from **localhost**, because Web Serial does not work when you double-click the file.

**Option A: VS Code Live Server**
1. Install the *Live Server* extension.
2. Right-click `index.html`, then choose **Open with Live Server**.

**Option B: Python**
```bash
python -m http.server 8000
```
Then open <http://localhost:8000>.

---

## 🔌 Connect the Arduino (Page 8)

1. Upload your sketch to the Arduino. A sample is provided on Page 8 under *Sample Arduino sketch*.
2. **Close the Arduino IDE Serial Monitor and Plotter.** Only one program can use the USB port.
3. Open the page in **Chrome or Edge** on a desktop, from `localhost` or an HTTPS site.
4. Set the **Baud rate** to match `Serial.begin(...)` in your sketch (9600 or 115200).
5. Set **Reference distance (cm)** to the sensor-to-empty-bottom distance of your box.
6. Click **🔌 Connect Arduino (USB)**, pick the Arduino's port, and make sure **Live USB** is selected.

### Supported serial formats

| Format | Example |
|---|---|
| Level | `LEVEL:65` or `WATER:65.5` |
| Distance | `DIST:12.4` |
| Both | `LEVEL:65.0 DIST:10.5` |
| Plain number | `65` (set to Level % or Distance in the dropdown) |
| Servo radar style | `90,23.` (angle, distance, ends with a full stop) |

Each normal reading should end with a newline (`Serial.println`). With a sweeping servo, only readings near the level angle (default 90° ± 15°) move the tank, matching a straight-down view of the water surface.

### Example wiring (adjust to your own)

| Part | Arduino pin |
|---|---|
| Sensor TRIG | D9 |
| Sensor ECHO | D10 |
| Green / Amber / Red LED | D4 / D5 / D6 (with 220–330 Ω resistors) |
| Buzzer | D7 |
| Power | 5 V and common GND |

Keep the electronics above and away from the water.

### Troubleshooting

| Problem | What to check |
|---|---|
| Connect button does nothing | Use Chrome or Edge and open from `localhost`/HTTPS |
| "Could not open the port" | Close the Arduino IDE Serial Monitor/Plotter and any other app using the port |
| Bytes RX stays 0 | Check the cable (some are charge-only), the uploaded sketch and the selected port |
| Garbled text or no lines | The baud rate does not match `Serial.begin()` |
| Data arrives but nothing moves | Switch to **Live USB** and check the reference distance |

---

## ☁️ Deploy (Render Static Site)

1. Push this repository to GitHub.
2. On [Render](https://render.com), choose **New → Static Site** and select the repo.
3. Leave **Build Command** empty and set **Publish Directory** to `.`
4. Deploy. Web Serial works on the HTTPS link, but the Arduino must be plugged into the computer running the browser.

---

## ⚠️ Limitations

- Measures **one point** (one box or container), not a whole area
- Splashing and condensation can disturb ultrasonic readings, so filtering helps but does not remove the problem
- Wi-Fi or power loss stops remote monitoring (local alarms keep working)
- Needs site-specific calibration, and is **not** designed for open-river deployment

## 🔭 Future scope

Solar power · Rain sensor · Rate-of-rise predictive alerts · Offline flash buffering · LoRa telemetry · Multi-station maps

---

## 👥 Team

**B.Tech CSE, 1st Year, GLA University, Mathura**

| # | Name | Roll No. |
|---|---|---|
| 1 | Nyasa Singh | 12615001052 |
| 2 | Kanhaiya Kumar Bhardwaj | 12615000717 |
| 3 | Dev Tiwari | 12615000488 |
| 4 | Chitrarth Sharma | 12615000452 |
| 5 | Nikhil Kumar | 12615001013 |
| 6 | Nirbhay Kushwaha | 12615001028 |
| 7 | Vedant Goyal | 12615001709 |

**Supervisor:** Mr. Pawan Kumar Sharma, Senior Trainer

---

## 📜 Disclaimer

FloodGuard is an **educational, bench-scale prototype**. It is **not a certified life-safety system** and must not be relied on for real flood warnings or emergency decisions. Always follow official alerts and local authorities.
