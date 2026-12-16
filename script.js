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

// Basemap 2: Esri World Imagery (Satellite)
const esriImageryLayer = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    maxZoom: 19,
    attribution: "Tiles &copy; Esri"
  }
);

// Basemap 3: OpenTopoMap (Elevation & Terrain)
const terrainLayer = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
  maxZoom: 17,
  attribution: "Map data: &copy; OpenTopoMap"
});

osmLayer.addTo(map);

// Layer groups for toggling Hazards vs. Evacuation Centers
const hazardGroup = L.layerGroup().addTo(map);
const evacuationGroup = L.layerGroup().addTo(map);

// Layer switcher control
L.control.layers(
  {
    "Street Map": osmLayer,
    "Satellite Imagery": esriImageryLayer,
    "Terrain & Elevation": terrainLayer
  },
  {
    "Hazard Zones": hazardGroup,
    "Evacuation Centers": evacuationGroup
  },
  { collapsed: false }
).addTo(map);

// Custom icon for Ormoc City Hall
const cityHallIcon = L.divIcon({
  className: "custom-gis-icon",
  html: <div style="background:#5b21b6; color:#fff; border:2px solid #fff; border-radius:50%; width:28px; height:28px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:12px; box-shadow:0 2px 6px rgba(0,0,0,0.45);">HQ</div>,
  iconSize:,
  iconAnchor: [14, 14]
});

// Plot reference marker for Ormoc City Hall
L.marker(ORMOC_CITY_HALL_COORDS, { icon: cityHallIcon })
  .addTo(map)
  .bindPopup(
    `<div class="hazard-popup">
      <h4>Ormoc City Hall (Reference Point)</h4>
      <p><strong>Type:</strong> LGU Command & Reference</p>
      <p><strong>Coordinates:</strong> ${ORMOC_CITY_HALL_COORDS[0].toFixed(5)}° N, ${ORMOC_CITY_HALL_COORDS[1].toFixed(5)}° E</p>
      <p><strong>Remarks:</strong> Primary civic reference marker for Ormoc City</p>
    </div>`
  );

// Custom green icon for Evacuation Centers
const evacIcon = L.divIcon({
  className: "custom-evac-icon",
  html: <div style="background:#15803d; color:#fff; border:2px solid #fff; border-radius:50%; width:26px; height:26px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:13px; box-shadow:0 2px 6px rgba(0,0,0,0.45);">E</div>,
  iconSize:,
  iconAnchor: [13, 13]
});

// Helper to prevent "undefined" or empty strings in popups
function safeText(value, fallback = "Not specified") {
  if (value === undefined || value === null) return fallback;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

// Conditional styling for both Points and Polygons
function getFeatureStyle(feature) {
  const properties = feature && feature.properties ? feature.properties : {};
  const featureType = safeText(properties.feature_type, "").toLowerCase();
  const riskLevel = safeText(properties.risk_level, "").toLowerCase();

  if (featureType.includes("evacuation")) {
    return {
      radius: 8,
      color: "#14532d",
      weight: 2,
      fillColor: "#16a34a",
      fillOpacity: 0.45
    };
  }

  if (riskLevel.includes("high")) {
    return {
      radius: 9,
      color: "#991b1b",
      weight: 2,
      fillColor: "#dc2626",
      fillOpacity: 0.42
    };
  }

  if (riskLevel.includes("moderate")) {
    return {
      radius: 9,
      color: "#9a3412",
      weight: 2,
      fillColor: "#f97316",
      fillOpacity: 0.42
    };
  }

  return {
    radius: 8,
    color: "#854d0e",
    weight: 2,
    fillColor: "#eab308",
    fillOpacity: 0.4
  };
}

// Bind formatted HTML popup with Google Maps navigation
function onEachFeature(feature, layer) {
  const props = feature && feature.properties ? feature.properties : {};
  const geomType = feature && feature.geometry ? feature.geometry.type : "";
  const coords =
    feature && feature.geometry && Array.isArray(feature.geometry.coordinates)
      ? feature.geometry.coordinates
      : [];

  let lat = "N/A";
  let lng = "N/A";
  let navButton = "";

  if (geomType === "Point" && typeof coords[0] === "number" && typeof coords[1] === "number") {
    lng = coords[0].toFixed(5);
    lat = coords[1].toFixed(5);
    navButton = `
      <a href="https://google.com{coords[1]},${coords[0]}" 
         target="_blank" 
         style="display:inline-block; margin-top:8px; padding:6px 10px; background:#1d4ed8; color:#ffffff; text-decoration:none; border-radius:4px; font-size:12px; font-weight:600;">
         Get Directions (Google Maps)
      </a>`;
  }

  const locationName = safeText(props.name, "Unnamed Ormoc Location");
  const featureType = safeText(props.feature_type, "Hazard / Shelter");
  const riskLevel = safeText(props.risk_level, "Unspecified");
  const capacityOrNotes = safeText(props.capacity_or_notes, "No remarks provided");

  const popupHtml = `
    <div class="hazard-popup">
      <h4>${locationName}</h4>
      <p><strong>Feature Type:</strong> ${featureType}</p>
      <p><strong>Risk Level:</strong> ${riskLevel}</p>
      ${geomType === "Point" ? <p><strong>Coordinates:</strong> ${lat}° N, ${lng}° E</p> : ""}
      <p><strong>Remarks / Capacity:</strong> ${capacityOrNotes}</p>
      ${navButton}
    </div>
  `;

  layer.bindPopup(popupHtml);
}

// Fetch and render GeoJSON onto the Leaflet map (fixed hyphenated filename!)
const statusBanner = document.getElementById("status-banner");

fetch("./data/ormoc-hazards-evacuation.geojson")
  .then((response) => {
    if (!response.ok) {
      throw new Error(HTTP ${response.status} while loading GeoJSON);
    }
    return response.json();
  })
  .then((geojsonData) => {
    const hazardLayer = L.geoJSON(geojsonData, {
      style: getFeatureStyle,
      pointToLayer: (feature, latlng) => {
        const featureType = safeText(feature.properties?.feature_type, "").toLowerCase();
        if (featureType.includes("evacuation")) {
          return L.marker(latlng, { icon: evacIcon });
        }
        const style = getFeatureStyle(feature);
        return L.circleMarker(latlng, { ...style, fillOpacity: 0.85 });
      },
      onEachFeature: (feature, layer) => {
        onEachFeature(feature, layer);
        const featureType = safeText(feature.properties?.feature_type, "").toLowerCase();
        if (featureType.includes("evacuation")) {
          layer.addTo(evacuationGroup);
        } else {
          layer.addTo(hazardGroup);
        }
      }
    });

    if (hazardLayer.getBounds().isValid()) {
      map.fitBounds(hazardLayer.getBounds().pad(0.12));
    }

    const count = Array.isArray(geojsonData.features) ? geojsonData.features.length : 0;
    if (statusBanner) {
      statusBanner.textContent = Ormoc City Loaded (${count} features);
    }
  })
  .catch((error) => {
    console.error("Error loading Ormoc GeoJSON:", error);
    if (statusBanner) {
      statusBanner.textContent = "Error loading GeoJSON data (check file path in /data)";
    }
  });
