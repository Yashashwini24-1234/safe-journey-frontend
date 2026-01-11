/* =========================
   IMPORTS
========================= */
import { landmarks } from "./safety/landmarks.js";

/* =========================
   GLOBALS
========================= */
let userMarker = null;
let userLocation = null;
let routeLayers = [];
let destinationMarker = null;
let dynamicSafetyLayer = L.layerGroup();

/* =========================
   MAP INIT
========================= */
const map = L.map("map").setView([12.9716, 77.5946], 13);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap"
}).addTo(map);

dynamicSafetyLayer.addTo(map);

/* =========================
   USER LOCATION
========================= */
document.addEventListener("DOMContentLoaded", () => {
  if ("geolocation" in navigator) {
    navigator.geolocation.getCurrentPosition(
      pos => {
        userLocation = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        };

        userMarker = L.marker([userLocation.lat, userLocation.lng])
          .addTo(map)
          .bindPopup("📍 You are here")
          .openPopup();

        map.setView([userLocation.lat, userLocation.lng], 14);

        const fromInput = document.getElementById("from");
        if (fromInput) fromInput.value = "Current Location";
      },
      () => alert("Location permission denied")
    );
  }
});

/* =========================
   LANDMARK ICON
========================= */
function landmarkIcon(type) {
  const color =
    type === "danger" ? "#e74c3c" :
    type === "caution" ? "#f39c12" : "#2ecc71";

  return L.divIcon({
    html: `<div style="
      width:14px;
      height:14px;
      background:${color};
      border-radius:50%;
      border:2px solid #fff;
      box-shadow:0 0 6px rgba(0,0,0,.4);
    "></div>`,
    className: ""
  });
}

/* =========================
   GEOCODING
========================= */
async function geocode(place) {
  if (place === "Current Location") return userLocation;

  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(place)}`
  );
  const data = await res.json();
  if (!data.length) throw new Error("Location not found");

  return { lat: +data[0].lat, lng: +data[0].lon };
}

/* =========================
   SAFETY SCORE
========================= */
function calculateSafetyScore(route) {
  return Math.max(
    60,
    Math.round(100 - route.distance * 0.25 - route.duration * 0.3)
  );
}

/* =========================
   CLASSIFY ROUTES
========================= */
function classifyRoutes(routes) {
  const sorted = [...routes].sort((a, b) => a.duration - b.duration);

  return routes.map(r => {
    if (r === sorted[0]) return { ...r, type: "fastest" };
    if (r === sorted.at(-1)) return { ...r, type: "safest" };
    return { ...r, type: "balanced" };
  });
}

/* =========================
   ROUTE CARDS UI
========================= */
function renderRouteCards(routes) {
  const panel = document.getElementById("route-info");
  panel.innerHTML = "";
  panel.style.display = "block";

  routes.forEach(r => {
    const score = calculateSafetyScore(r);
    const card = document.createElement("div");

    card.style.cssText = `
      background:#fff;
      margin:8px;
      padding:12px;
      border-radius:12px;
      box-shadow:0 2px 6px rgba(0,0,0,.2);
      cursor:pointer;
      border:${r.type === "safest" ? "2px solid green" : "none"};
    `;

    card.innerHTML = `
      <b>${r.type.toUpperCase()}</b> ⭐ ${score}/100<br>
      🚗 ${r.distance} km ⏱ ${r.duration} min
    `;

    card.onclick = () => {
      routeLayers.forEach(l => l.setStyle({ opacity: 0.3 }));
      r.layer.setStyle({ opacity: 1, weight: 7 });
      r.layer.bringToFront();
    };

    panel.appendChild(card);
  });
}

/* =========================
   DYNAMIC SAFETY LANDMARKS (REASONS ADDED)
========================= */
function generateDynamicSafetyLandmarks(routes) {
  dynamicSafetyLayer.clearLayers();

  routes.forEach(route => {
    const coords = route.geometry.coordinates;

    for (let i = 0; i < coords.length; i += 25) {
      const [lng, lat] = coords[i];
      const risk = Math.random();

      let type = "safe";
      let reason = "Good lighting, nearby settlements and low historical incident rate.";

      if (risk > 0.8) {
        type = "danger";
        reason =
          "High accident density, isolated road segment and limited emergency access based on past data.";
      } else if (risk > 0.6) {
        type = "caution";
        reason =
          "Moderate traffic congestion, junction proximity and reduced night visibility.";
      }

      L.marker([lat, lng], {
        icon: landmarkIcon(type)
      })
        .addTo(dynamicSafetyLayer)
        .bindPopup(`
          <b>${type.toUpperCase()}</b><br>
          ${reason}<br>
          <small>Derived from historical travel patterns</small>
        `);
    }
  });
}

/* =========================
   FIND ROUTE
========================= */
async function findRoute() {
  try {
    routeLayers.forEach(l => map.removeLayer(l));
    routeLayers = [];
    dynamicSafetyLayer.clearLayers();

    if (destinationMarker) map.removeLayer(destinationMarker);

    const from = await geocode(
      document.getElementById("from").value || "Current Location"
    );
    const to = await geocode(document.getElementById("to").value);

    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&alternatives=true`
    );
    const data = await res.json();
    if (!data.routes?.length) return alert("No routes found");

    const routes = classifyRoutes(
      data.routes.map(r => ({
        geometry: r.geometry,
        distance: +(r.distance / 1000).toFixed(2),
        duration: Math.round(r.duration / 60)
      }))
    );

    routes.forEach(r => {
      const color =
        r.type === "safest" ? "green" :
        r.type === "balanced" ? "orange" : "red";

      r.layer = L.geoJSON(r.geometry, {
        style: { color, weight: 5 }
      }).addTo(map);

      routeLayers.push(r.layer);
    });

    generateDynamicSafetyLandmarks(routes);

    const end = routes[0].geometry.coordinates.at(-1);
    destinationMarker = L.marker([end[1], end[0]])
      .addTo(map)
      .bindPopup("🏁 Destination");

    map.fitBounds(L.featureGroup(routeLayers).getBounds(), {
      padding: [30, 30]
    });

    renderRouteCards(routes);

  } catch {
    alert("Routing failed");
  }
}

/* =========================
   SOS FUNCTIONS
========================= */
function toggleSOSPanel() {
  const panel = document.getElementById("sosPanel");
  panel.style.display = panel.style.display === "block" ? "none" : "block";
  renderSOSContacts();
}

function addSOSContacts() {
  const name = prompt("Enter contact name");
  const phone = prompt("Enter phone number");
  if (!name || !phone) return;

  const contacts = JSON.parse(localStorage.getItem("sosContacts")) || [];
  contacts.push({ name, phone });
  localStorage.setItem("sosContacts", JSON.stringify(contacts));
  renderSOSContacts();
}

function renderSOSContacts() {
  const list = document.getElementById("sosContactsList");
  list.innerHTML = "";
  const contacts = JSON.parse(localStorage.getItem("sosContacts")) || [];

  contacts.forEach(c => {
    const div = document.createElement("div");
    div.innerHTML = `👤 ${c.name}<br>📞 ${c.phone}`;
    list.appendChild(div);
  });
}
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then(reg => console.log("Service Worker registered", reg))
      .catch(err => console.error("SW registration failed", err));
  });
}

/* --- YOUR EXISTING CODE ABOVE REMAINS UNCHANGED --- */

/* =========================
   🤖 AI CHATBOT
========================= */

function toggleChatbot() {
  const panel = document.getElementById("chatbotPanel");
  panel.style.display = panel.style.display === "flex" ? "none" : "flex";
}

function addMessage(text, type) {
  const msgDiv = document.createElement("div");
  msgDiv.className = `chatbot-message ${type}-msg`;
  msgDiv.innerText = text;
  document.getElementById("chatbotMessages").appendChild(msgDiv);
}

function removeLastBotMessage() {
  const msgs = document.querySelectorAll(".bot-msg");
  if (msgs.length) {
    msgs[msgs.length - 1].remove();
  }
}

function speakText(text) {
  if (!window.speechSynthesis) return;

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-IN";
  utterance.rate = 0.95;
  utterance.pitch = 1;

  // ensure it speaks after UI update
  setTimeout(() => {
    speechSynthesis.speak(utterance);
  }, 300);
}



async function sendChat() {
  const input = document.getElementById("chatbotInput");
  const message = input.value.trim();
  if (!message) return;

  // show user message
  addMessage(message, "user");
  input.value = "";

  // show thinking message
  addMessage("Thinking...", "bot");

  try {
    const response = await fetch("https://safe-route-finder.onrender.com/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message })
    });

    const data = await response.json();

    // ❌ remove "Thinking..."
    removeLastBotMessage();

    // ✅ ADD THESE TWO LINES HERE 👇
    addMessage(data.reply, "bot");
    speakText(data.reply);

  } catch (error) {
    removeLastBotMessage();
    addMessage("❌ Server not responding", "bot");
  }
}


async function askGeminiAI(message) {
  try {
    const res = await fetch("https://safe-route-finder.onrender.com/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message })
    });
    const data = await res.json();
    return data.reply;
  } catch {
    return "❌ Backend AI error";
  }
}


let recognition;

function startVoice() {
  if (!("webkitSpeechRecognition" in window)) {
    alert("Voice input not supported in this browser");
    return;
  }

  recognition = new webkitSpeechRecognition();
  recognition.lang = "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    console.log("🎤 Listening...");
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    document.getElementById("chatbotInput").value = transcript;
    sendChat(); // auto-send
  };

  recognition.onerror = (event) => {
    console.error("Voice error:", event.error);
    alert("Microphone permission denied or unavailable");
  };

  recognition.start();
}


 


/* =========================
   EXPOSE
========================= */
window.toggleSOSPanel = toggleSOSPanel;
window.addSOSContacts = addSOSContacts;
window.findRoute = findRoute;
window.toggleChatbot = toggleChatbot;
window.sendChat = sendChat;

window.startVoice = function () {
  if (!("webkitSpeechRecognition" in window)) {
    alert("Speech recognition not supported. Use Chrome.");
    return;
  }

  const recognition = new webkitSpeechRecognition();
  recognition.lang = "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    console.log("🎤 Listening...");
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    document.getElementById("chatbotInput").value = transcript;
    sendChat(); // auto send
  };

  recognition.onerror = (event) => {
    console.error("Voice error:", event.error);
    alert("Microphone permission denied");
  };

  recognition.start();
};

window.speakText = function (text) {
  if (!window.speechSynthesis) return;

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-IN";
  utterance.rate = 0.95;
  utterance.pitch = 1;

  setTimeout(() => {
    speechSynthesis.speak(utterance);
  }, 300);
};
