// Primary reference point: Ormoc City Hall coordinates (lat, lng)
const ORMOC_CITY_HALL_COORDS = [11.02465, 124.6051];
const ORMOC_CENTER = [11.025, 124.625];
const INITIAL_ZOOM = 12;

// Initialize Leaflet map centered on Ormoc City
const map = L.map("map", {
  center: ORMOC_CENTER,
  zoom: INITIAL_ZOOM
});

// Basemap 1: OpenStreetMap
const osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "&copy; OpenStreetMap contributors"
});

// Basemap 2: Esri World Imagery
const esriImageryLayer = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    maxZoom: 19,
    attribution: "Tiles &copy; Esri"
  }
);

osmLayer.addTo(map);

// Layer switcher control
L.control.layers(
  {
    "OpenStreetMap": osmLayer,
    "Esri World Imagery": esriImageryLayer
  },
  null,
  { collapsed: false }
).addTo(map);

// Plot reference marker for Ormoc City Hall
L.circleMarker(ORMOC_CITY_HALL_COORDS, {
  radius: 8,
  color: "#1e1b4b",
  weight: 2,
  fillColor: "#7c3aed",
  fillOpacity: 0.95
})
  .addTo(map)
  .bindPopup(
    `<div class="hazard-popup">
      <h4>Ormoc City Hall (Reference Point)</h4>
      <p><strong>Type:</strong> LGU Reference Point</p>
      <p><strong>Coordinates:</strong> ${ORMOC_CITY_HALL_COORDS[0].toFixed(5)}° N, ${ORMOC_CITY_HALL_COORDS[1].toFixed(5)}° E</p>
      <p><strong>Remarks:</strong> Primary civic reference marker for Ormoc City</p>
    </div>`
  );

// Helper to prevent "undefined" or empty strings in popups
function safeText(value, fallback = "Not specified") {
  if (value === undefined || value === null) return fallback;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

// Conditional styling based on feature_type and risk_level
function getFeatureStyle(properties = {}) {
  const featureType = safeText(properties.feature_type, "").toLowerCase();
  const riskLevel = safeText(properties.risk_level, "").toLowerCase();

  if (featureType.includes("evacuation")) {
    return {
      radius: 8,
      color: "#1e3a8a",
      weight: 2,
      fillColor: "#2563eb",
      fillOpacity: 0.9
    };
  }

  if (riskLevel === "high") {
    return {
      radius: 8,
      color: "#7f1d1d",
      weight: 2,
      fillColor: "#dc2626",
      fillOpacity: 0.88
    };
  }

  if (riskLevel === "moderate") {
    return {
      radius: 8,
      color: "#7c2d12",
      weight: 2,
      fillColor: "#f97316",
      fillOpacity: 0.88
    };
  }

  return {
    radius: 8,
    color: "#14532d",
    weight: 2,
    fillColor: "#16a34a",
    fillOpacity: 0.88
  };
}

// Bind formatted HTML popup to each GeoJSON feature
function onEachFeature(feature, layer) {
  const props = feature && feature.properties ? feature.properties : {};
  const coords =
    feature && feature.geometry && Array.isArray(feature.geometry.coordinates)
      ? feature.geometry.coordinates
      : [];

  const lng = typeof coords[0] === "number" ? coords[0].toFixed(5) : "N/A";
  const lat = typeof coords[1] === "number" ? coords[1].toFixed(5) : "N/A";

  const locationName = safeText(props.name, "Unnamed Ormoc Location");
  const featureType = safeText(props.feature_type, "Hazard / Shelter");
  const riskLevel = safeText(props.risk_level, "Unspecified");
  const capacityOrNotes = safeText(props.capacity_or_notes, "No remarks provided");

  const popupHtml = `
    <div class="hazard-popup">
      <h4>${locationName}</h4>
      <p><strong>Feature Type:</strong> ${featureType}</p>
      <p><strong>Risk Level:</strong> ${riskLevel}</p>
      <p><strong>Coordinates:</strong> ${lat}° N, ${lng}° E</p>
      <p><strong>Remarks / Capacity:</strong> ${capacityOrNotes}</p>
    </div>
  `;

  layer.bindPopup(popupHtml);
}

// Fetch and render GeoJSON onto the Leaflet map
const statusBanner = document.getElementById("status-banner");

fetch("./data/ormoc_hazards_evacuation.geojson")
  .then((response) => {
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} while loading GeoJSON`);
    }
    return response.json();
  })
  .then((geojsonData) => {
    const hazardLayer = L.geoJSON(geojsonData, {
      pointToLayer: (feature, latlng) => {
        const style = getFeatureStyle(feature.properties);
        return L.circleMarker(latlng, style);
      },
      onEachFeature: onEachFeature
    }).addTo(map);

    if (hazardLayer.getBounds().isValid()) {
      map.fitBounds(hazardLayer.getBounds().pad(0.12));
    }

    const count = Array.isArray(geojsonData.features) ? geojsonData.features.length : 0;
    if (statusBanner) {
      statusBanner.textContent = `Ormoc City Loaded (${count} features)`;
    }
  })
  .catch((error) => {
    console.error("Error loading Ormoc GeoJSON:", error);
    if (statusBanner) {
      statusBanner.textContent = "Error loading GeoJSON data (serve via local server or GitHub Pages)";
    }
  });
