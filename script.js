const ORMOC_CITY_HALL_COORDS = [11.02465, 124.6051];
const ORMOC_BOUNDS = L.latLngBounds(
  [10.950, 124.550],
  [11.160, 124.740]
);

const map = L.map("map", {
  center: ORMOC_CITY_HALL_COORDS,
  zoom: 12,
  minZoom: 11,
  maxZoom: 18,
  maxBounds: ORMOC_BOUNDS,
  maxBoundsViscosity: 1.0
});

// Keyless basemaps (avoids Carto API key watermarks)
const osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "&copy; OpenStreetMap contributors"
});

const esriImageryLayer = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    maxZoom: 19,
    attribution: "Tiles &copy; Esri"
  }
);

osmLayer.addTo(map);

L.control.layers(
  {
    "OpenStreetMap": osmLayer,
    "Esri World Imagery": esriImageryLayer
  },
  null,
  { position: "topright", collapsed: true }
).addTo(map);

function safeText(value, fallback = "Not specified") {
  if (value === undefined || value === null) return fallback;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function formatHazardType(featureType, riskLevel) {
  const t = featureType.toLowerCase();
  const r = riskLevel.toLowerCase();
  if (t.includes("evacuation") || r === "safe") return "None (Designated Evacuation Center)";
  if (t.includes("flood")) return "Flood Hazard";
  if (t.includes("landslide")) return "Landslide Hazard";
  return featureType || "Unspecified Hazard";
}

function getStyle(featureType, riskLevel) {
  const t = featureType.toLowerCase();
  const r = riskLevel.toLowerCase();

  if (t.includes("evacuation")) {
    return { radius: 8, color: "#1e3a8a", weight: 2, fillColor: "#2563eb", fillOpacity: 0.92 };
  }
  if (r === "high") {
    return { radius: 8, color: "#7f1d1d", weight: 2, fillColor: "#dc2626", fillOpacity: 0.9 };
  }
  if (r === "moderate") {
    return { radius: 8, color: "#7c2d12", weight: 2, fillColor: "#f97316", fillOpacity: 0.9 };
  }
  return { radius: 8, color: "#14532d", weight: 2, fillColor: "#16a34a", fillOpacity: 0.9 };
}

const refMarker = L.circleMarker(ORMOC_CITY_HALL_COORDS, {
  radius: 8,
  color: "#4c1d95",
  weight: 2,
  fillColor: "#8b5cf6",
  fillOpacity: 0.95
}).bindPopup(`
  <div class="hazard-popup">
    <h4>Ormoc City Hall (Reference Point)</h4>
    <p><strong>Feature Type:</strong> LGU Reference Point</p>
    <p><strong>Hazard Type:</strong> N/A (Civic Reference)</p>
    <p><strong>Risk Level:</strong> Reference</p>
    <p><strong>Coordinates:</strong> ${ORMOC_CITY_HALL_COORDS[0].toFixed(5)}° N, ${ORMOC_CITY_HALL_COORDS[1].toFixed(5)}° E</p>
    <p><strong>Remarks / Capacity:</strong> Primary civic reference marker for Ormoc City</p>
  </div>
`);

const featureLayerGroup = L.layerGroup().addTo(map);
let routeLine = null;
let allRecords = [];

// DOM references
const searchInput = document.getElementById("search-input");
const sectorSelect = document.getElementById("sector-select");
const filterEvac = document.getElementById("filter-evac");
const filterHigh = document.getElementById("filter-high");
const filterModerate = document.getElementById("filter-moderate");
const filterLow = document.getElementById("filter-low");
const filterRef = document.getElementById("filter-ref");
const hazardSelect = document.getElementById("hazard-select");
const nearestResult = document.getElementById("nearest-result");
const sitesListEl = document.getElementById("sites-list");
const visibleCountEl = document.getElementById("visible-count");
const statusTextEl = document.getElementById("status-text");
const kpiSheltersEl = document.getElementById("kpi-shelters");
const kpiHazardsEl = document.getElementById("kpi-hazards");

function matchesFilters(rec) {
  const query = searchInput.value.trim().toLowerCase();
  const sector = sectorSelect.value;
  const typeLower = rec.featureType.toLowerCase();
  const riskLower = rec.riskLevel.toLowerCase();
  const isEvac = typeLower.includes("evacuation");

  if (sector === "FLOOD" && !typeLower.includes("flood")) return false;
  if (sector === "LANDSLIDE" && !typeLower.includes("landslide")) return false;
  if (sector === "SHELTER" && !isEvac) return false;

  if (isEvac && !filterEvac.checked) return false;
  if (!isEvac && riskLower === "high" && !filterHigh.checked) return false;
  if (!isEvac && riskLower === "moderate" && !filterModerate.checked) return false;
  if (!isEvac && riskLower === "low" && !filterLow.checked) return false;

  if (query.length > 0) {
    const haystack = `${rec.name} ${rec.featureType} ${rec.hazardType} ${rec.riskLevel} ${rec.notes}`.toLowerCase();
    if (!haystack.includes(query)) return false;
  }

  return true;
}

function showNearestShelter(hazardId) {
  if (!hazardId) {
    nearestResult.textContent = "No hazard selected yet.";
    if (routeLine) {
      map.removeLayer(routeLine);
      routeLine = null;
    }
    return;
  }

  const hazard = allRecords.find((r) => r.id === hazardId && !r.featureType.toLowerCase().includes("evacuation"));
  const shelters = allRecords.filter((r) => r.featureType.toLowerCase().includes("evacuation"));

  if (!hazard || shelters.length === 0) {
    nearestResult.textContent = "Unable to calculate nearest shelter.";
    return;
  }

  const hLatLng = L.latLng(hazard.lat, hazard.lng);
  let best = null;
  let bestMeters = Infinity;

  shelters.forEach((s) => {
    const d = hLatLng.distanceTo(L.latLng(s.lat, s.lng));
    if (d < bestMeters) {
      bestMeters = d;
      best = s;
    }
  });

  if (routeLine) {
    map.removeLayer(routeLine);
  }

  routeLine = L.polyline(
    [
      [hazard.lat, hazard.lng],
      [best.lat, best.lng]
    ],
    { color: "#38bdf8", weight: 3, dashArray: "6, 6" }
  ).addTo(map);

  map.fitBounds(routeLine.getBounds().pad(0.25));

  const km = (bestMeters / 1000).toFixed(2);
  nearestResult.innerHTML = `
    <strong>From:</strong> ${hazard.name} (${hazard.riskLevel} ${hazard.hazardType})<br />
    <strong>Nearest Shelter:</strong> ${best.name}<br />
    <strong>Straight-line Distance:</strong> ${km} km (${Math.round(bestMeters)} m)
  `;
}

function renderFilteredView() {
  featureLayerGroup.clearLayers();
  sitesListEl.innerHTML = "";

  if (filterRef.checked) {
    refMarker.addTo(featureLayerGroup);
  }

  const visible = allRecords.filter(matchesFilters);
  visibleCountEl.textContent = String(visible.length);

  visible.forEach((rec) => {
    const marker = L.circleMarker([rec.lat, rec.lng], getStyle(rec.featureType, rec.riskLevel))
      .bindPopup(`
        <div class="hazard-popup">
          <h4>${rec.name}</h4>
          <p><strong>Feature Type:</strong> ${rec.featureType}</p>
          <p><strong>Hazard Type:</strong> ${rec.hazardType}</p>
          <p><strong>Risk Level:</strong> ${rec.riskLevel}</p>
          <p><strong>Coordinates:</strong> ${rec.lat.toFixed(5)}° N, ${rec.lng.toFixed(5)}° E</p>
          <p><strong>Remarks / Capacity:</strong> ${rec.notes}</p>
        </div>
      `)
      .on("click", () => {
        if (!rec.featureType.toLowerCase().includes("evacuation")) {
          hazardSelect.value = rec.id;
          showNearestShelter(rec.id);
        }
      });

    marker.addTo(featureLayerGroup);

    const li = document.createElement("li");
    li.className = "site-item";
    li.innerHTML = `
      <div class="site-item-title">
        <span>${rec.name}</span>
        <span class="site-tag">${rec.riskLevel}</span>
      </div>
      <div class="site-item-meta">${rec.featureType} &bull; ${rec.hazardType}</div>
    `;
    li.addEventListener("click", () => {
      map.setView([rec.lat, rec.lng], 14);
      marker.openPopup();
      if (!rec.featureType.toLowerCase().includes("evacuation")) {
        hazardSelect.value = rec.id;
        showNearestShelter(rec.id);
      }
    });
    sitesListEl.appendChild(li);
  });
}

[searchInput, sectorSelect, filterEvac, filterHigh, filterModerate, filterLow, filterRef].forEach((el) => {
  el.addEventListener("input", renderFilteredView);
  el.addEventListener("change", renderFilteredView);
});

hazardSelect.addEventListener("change", (e) => {
  showNearestShelter(e.target.value);
});

fetch("./data/ormoc_hazards_evacuation.geojson")
  .then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  })
  .then((geojson) => {
    const features = Array.isArray(geojson.features) ? geojson.features : [];
    allRecords = features.map((f, idx) => {
      const props = f.properties || {};
      const coords = (f.geometry && f.geometry.coordinates) || [];
      const lng = typeof coords[0] === "number" ? coords[0] : 124.6075;
      const lat = typeof coords[1] === "number" ? coords[1] : 11.0064;
      const featureType = safeText(props.feature_type, "Hazard");
      const riskLevel = safeText(props.risk_level, "Unspecified");
      return {
        id: safeText(props.id, `FEAT-${idx + 1}`),
        name: safeText(props.name, "Unnamed Ormoc Location"),
        featureType,
        hazardType: formatHazardType(featureType, riskLevel),
        riskLevel,
        notes: safeText(props.capacity_or_notes, "No remarks provided"),
        lat,
        lng
      };
    });

    const shelterCount = allRecords.filter((r) => r.featureType.toLowerCase().includes("evacuation")).length;
    const hazardCount = allRecords.length - shelterCount;
    kpiSheltersEl.textContent = String(shelterCount);
    kpiHazardsEl.textContent = String(hazardCount);

    allRecords
      .filter((r) => !r.featureType.toLowerCase().includes("evacuation"))
      .forEach((h) => {
        const opt = document.createElement("option");
        opt.value = h.id;
        opt.textContent = `${h.name} (${h.riskLevel} ${h.featureType})`;
        hazardSelect.appendChild(opt);
      });

    statusTextEl.textContent = `${allRecords.length} loaded`;
    renderFilteredView();
    map.fitBounds(ORMOC_BOUNDS);
  })
  .catch((err) => {
    console.error("Failed to load GeoJSON:", err);
    statusTextEl.textContent = "Load error";
    nearestResult.textContent = "Run via a local server or GitHub Pages so ./data/ormoc_hazards_evacuation.geojson can load.";
  });
