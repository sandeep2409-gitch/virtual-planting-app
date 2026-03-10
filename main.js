// Leaflet and App Logic
const NOMINATIM_BASE_URL = "https://nominatim.openstreetmap.org/search";

// State Management
let map;
let markers = [];
let currentPosition = null;
let currentAddress = "";
let selectedTree = { type: "White Oak", icon: "oak" };
let currentUser = JSON.parse(localStorage.getItem("rootcause_user") || "null");

const TREE_ICONS = {
  oak: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:100%; height:100%;"><path d="M12 19V5M12 5l-7 7M12 5l7 7"/></svg>',
  evergreen:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:100%; height:100%;"><path d="M12 3L5 12h14L12 3zM12 12l-7 7h14l-7-7zM12 19v2"/></svg>',
  cherry:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:100%; height:100%;"><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>',
  palm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:100%; height:100%;"><path d="M12 22V12M12 12c0-3 2-5 5-5M12 12c0-3-2-5-5-5M12 12c2-1 4-3 4-6M12 12c-2-1-4-3-4-6"/></svg>',
};

// Initialization
document.addEventListener("DOMContentLoaded", () => {
  initMap();
  initEventListeners();
  loadPlantedTrees();
  updateUserUI();
  initLandingPage();
});

function initMap() {
  // Start with a beautiful view of Earth
  map = L.map("map", {
    zoomControl: false,
    attributionControl: true,
  }).setView([20, 0], 2);

  // Satellite view (Esri World Imagery)
  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
      maxZoom: 19,
      attribution: "Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EBP, and the GIS User Community",
    },
  ).addTo(map);

  // Hybrid labels (Esri Reference World Boundaries and Places)
  L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    {
      maxZoom: 19,
      opacity: 0.8, // Subtle labels
    },
  ).addTo(map);

  // Re-position zoom control to bottom right
  L.control
    .zoom({
      position: "bottomright",
    })
    .addTo(map);
}

function initEventListeners() {
  const searchBtn = document.getElementById("search-btn");
  const addressInput = document.getElementById("address-input");
  const plantBtn = document.getElementById("plant-btn");
  const toggleHistory = document.getElementById("toggle-history");
  const historyPanel = document.getElementById("history-panel");

  searchBtn.addEventListener("click", handleSearch);
  addressInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") handleSearch();
  });

  plantBtn.addEventListener("click", handlePlanting);

  toggleHistory.addEventListener("click", () => {
    historyPanel.classList.toggle("expanded");
  });

  // Tree Selection
  const treeOptions = document.querySelectorAll(".tree-option");
  treeOptions.forEach((opt) => {
    opt.addEventListener("click", () => {
      treeOptions.forEach((o) => o.classList.remove("active"));
      opt.classList.add("active");
      selectedTree = {
        type: opt.dataset.type,
        icon: opt.dataset.icon,
      };
    });
  });

  // Auth Event Listeners
  const loginTriggerBtn = document.getElementById("login-trigger-btn");
  const authModal = document.getElementById("auth-modal");
  const closeAuth = document.getElementById("close-auth");
  const authForm = document.getElementById("auth-form");

  if (loginTriggerBtn) {
    loginTriggerBtn.addEventListener("click", () => toggleAuthModal(true));
  }
  if (closeAuth) {
    closeAuth.addEventListener("click", () => toggleAuthModal(false));
  }
  if (authForm) {
    authForm.addEventListener("submit", handleAuthSubmit);
  }

  // Dashboard Event Listeners
  const closeDash = document.getElementById("close-dashboard");
  const logoutDash = document.getElementById("logout-btn-dash");

  if (closeDash) {
    closeDash.addEventListener("click", () => toggleDashboard(false));
  }
  if (logoutDash) {
    logoutDash.addEventListener("click", handleLogout);
  }
}

function initLandingPage() {
  const startBtn = document.getElementById("start-btn");
  const landingPage = document.getElementById("landing-page");

  if (startBtn && landingPage) {
    startBtn.addEventListener("click", () => {
      landingPage.classList.add("fade-out");

      // Fly to a starting location or just zoom in
      map.flyTo([20, 10], 4, {
        duration: 3,
        easeLinearity: 0.25,
      });

      // Optional: Trigger login if not logged in
      if (!currentUser) {
        setTimeout(() => {
          toggleAuthModal(true);
        }, 3000);
      }
    });
  }
}

function toggleAuthModal(show) {
  const modal = document.getElementById("auth-modal");
  if (show) {
    modal.classList.remove("modal-hidden");
  } else {
    modal.classList.add("modal-hidden");
  }
}

function handleAuthSubmit(e) {
  e.preventDefault();
  const username = document.getElementById("username").value;
  const email = document.getElementById("email").value;

  if (username) {
    currentUser = { name: username, email: email };
    localStorage.setItem("rootcause_user", JSON.stringify(currentUser));
    updateUserUI();
    toggleAuthModal(false);
  }
}

function updateUserUI() {
  const userProfile = document.getElementById("user-profile");
  if (currentUser) {
    userProfile.innerHTML = `
            <div class="user-badge" style="cursor: pointer;">
                <div class="user-avatar">${currentUser.name.charAt(0).toUpperCase()}</div>
                <span class="user-name">${currentUser.name}</span>
            </div>
        `;
    userProfile.addEventListener("click", () => toggleDashboard(true));
  } else {
    userProfile.innerHTML = `<button id="login-trigger-btn" class="secondary-btn">Login</button>`;
    const loginBtn = document.getElementById("login-trigger-btn");
    if (loginBtn) {
      loginBtn.addEventListener("click", () => toggleAuthModal(true));
    }
  }
}

function toggleDashboard(show) {
  const modal = document.getElementById("dashboard-modal");
  if (show) {
    modal.classList.remove("modal-hidden");
    renderDashboardInfo();
  } else {
    modal.classList.add("modal-hidden");
  }
}

function renderDashboardInfo() {
  if (!currentUser) return;

  // Sidebar info
  document.getElementById("dash-user-name").innerText = currentUser.name;
  document.getElementById("dash-user-avatar").innerText = currentUser.name
    .charAt(0)
    .toUpperCase();
  document.getElementById("dash-user-email").innerText =
    currentUser.email || "Climate Advocate";

  // Get user trees
  const allTrees = JSON.parse(localStorage.getItem("planted_trees") || "[]");
  const userTrees = allTrees.filter((t) => t.planter === currentUser.name);

  // Stats
  document.getElementById("user-tree-count").innerText = userTrees.length;

  // List
  const listContainer = document.getElementById("user-plantings-list");
  if (userTrees.length === 0) {
    listContainer.innerHTML = `
            <div class="empty-state">
                <span>🌱</span>
                <p>You haven't planted any trees yet. Start today!</p>
            </div>
        `;
  } else {
    listContainer.innerHTML = userTrees
      .map(
        (tree, index) => `
            <div class="plant-card" onclick="window.teleportToTree(${tree.lat}, ${tree.lon})">
                <div class="plant-card-icon">${TREE_ICONS[tree.icon] || TREE_ICONS["oak"]}</div>
                <div class="plant-card-info">
                    <h4>${tree.type}</h4>
                    <p class="plant-card-loc">${tree.address.split(",").slice(0, 2).join(",")}</p>
                    <div class="plant-card-date">${new Date(tree.timestamp).toLocaleDateString()}</div>
                </div>
            </div>
        `,
      )
      .join("");
  }
}

// Global helper for dashboard cards
window.teleportToTree = (lat, lon) => {
  toggleDashboard(false);
  map.flyTo([lat, lon], 17, { duration: 1.5 });
};

function handleLogout() {
  currentUser = null;
  localStorage.removeItem("rootcause_user");
  updateUserUI();
  toggleDashboard(false);
}

async function handleSearch() {
  const query = document.getElementById("address-input").value;
  const statusEl = document.getElementById("geocoding-status");
  const plantPanel = document.getElementById("plant-panel");

  if (!query) return;

  statusEl.innerText = "🔍 Finding location...";
  statusEl.style.color = "var(--text)";

  try {
    const response = await fetch(
      `${NOMINATIM_BASE_URL}?q=${encodeURIComponent(query)}&format=json&limit=1`,
    );
    const data = await response.json();

    if (data && data.length > 0) {
      const result = data[0];
      const lat = parseFloat(result.lat);
      const lon = parseFloat(result.lon);
      currentPosition = [lat, lon];
      currentAddress = result.display_name;

      statusEl.innerText = "📍 Location found!";
      statusEl.style.color = "var(--secondary)";

      // Step 5: FLY-TO
      map.flyTo([lat, lon], 16, {
        duration: 2,
        easeLinearity: 0.25,
      });

      // Show Plant Panel
      plantPanel.classList.remove("hidden");
    } else {
      statusEl.innerText = "❌ Location not found. Try a specific address.";
      statusEl.style.color = "#e74c3c";
      plantPanel.classList.add("hidden");
    }
  } catch (error) {
    console.error("Geocoding error:", error);
    statusEl.innerText = "⚠️ Error finding location. Please try again.";
    statusEl.style.color = "#e74c3c";
  }
}

function handlePlanting() {
  if (!currentPosition) return;

  if (!currentUser) {
    toggleAuthModal(true);
    return;
  }

  // Step 6: DROP MARKER
  const treeMarker = createCustomMarker(
    currentPosition,
    selectedTree.icon,
    selectedTree.type,
    currentUser.name,
    new Date().toISOString(),
    true,
  );
  treeMarker.addTo(map);

  // Step 7: STORE DATA
  const newTree = {
    lat: currentPosition[0],
    lon: currentPosition[1],
    type: selectedTree.type,
    icon: selectedTree.icon,
    address: currentAddress,
    planter: currentUser.name,
    timestamp: new Date().toISOString(),
  };
  saveTreeToStorage(newTree);

  // Step 8: SENTENCE GENERATOR
  showSuccessNotification(newTree);

  // Add to History UI
  addTreeToHistoryList(newTree);

  // Feedback
  playSuccessSound();
}

function createCustomMarker(
  latlng,
  iconKey,
  treeType,
  planter,
  timestamp,
  isNew = false,
) {
  const iconHtml = TREE_ICONS[iconKey] || TREE_ICONS["oak"];
  const customIcon = L.divIcon({
    html: `<div class="custom-tree-marker ${isNew ? "animate-pop" : ""}"><span>${iconHtml}</span></div>`,
    className: "",
    iconSize: [40, 40],
    iconAnchor: [20, 20], // Centered for SVG
  });

  const marker = L.marker(latlng, { icon: customIcon });
  const dateStr = new Date(timestamp).toLocaleDateString();

  marker.bindPopup(`
        <div style="font-family: 'Inter', sans-serif; min-width: 150px;">
            <strong style="color: var(--primary); font-size: 1.1rem;">${treeType}</strong>
            <div style="font-size: 0.8rem; color: #666; margin-top: 2px;">Planted on ${dateStr}</div>
            <div class="planter-info">
                <div class="planter-avatar">${planter ? planter.charAt(0).toUpperCase() : "?"}</div>
                <div class="planter-name">Planted by ${planter || "Anonymous"}</div>
            </div>
        </div>
    `);

  return marker;
}

function showSuccessNotification(tree) {
  const notif = document.getElementById("success-notification");
  const msg = document.getElementById("success-message");

  // RoadMap Step 8: Build the Sentence
  msg.innerText = `A ${tree.type} has been successfully planted at ${tree.address.split(",").slice(0, 3).join(",")}.`;

  notif.classList.remove("hidden");

  // Auto-hide after 5 seconds
  setTimeout(() => {
    notif.classList.add("hidden");
  }, 6000);
}

function saveTreeToStorage(tree) {
  let trees = JSON.parse(localStorage.getItem("planted_trees") || "[]");
  trees.push(tree);
  localStorage.setItem("planted_trees", JSON.stringify(trees));
}

function loadPlantedTrees() {
  const trees = JSON.parse(localStorage.getItem("planted_trees") || "[]");
  trees.forEach((tree) => {
    createCustomMarker(
      [tree.lat, tree.lon],
      tree.icon,
      tree.type,
      tree.planter,
      tree.timestamp,
    ).addTo(map);
    addTreeToHistoryList(tree);
  });
}

function addTreeToHistoryList(tree) {
  const list = document.getElementById("history-list");
  const li = document.createElement("li");
  li.className = "history-item";

  const date = new Date(tree.timestamp).toLocaleDateString();
  const shortAddress = tree.address.split(",").slice(0, 2).join(",");

  li.innerHTML = `
        <div class="history-item-header">
            <div class="history-icon-small">${TREE_ICONS[tree.icon] || TREE_ICONS["oak"]}</div>
            <span>${tree.type}</span>
        </div>
        <div class="history-address">${shortAddress}</div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 0.5rem;">
            <span style="font-size: 0.7rem; color: var(--primary); font-weight: 600;">👤 ${tree.planter || "Anonymous"}</span>
            <span style="font-size: 0.7rem; color: #aaa;">${date}</span>
        </div>
    `;

  li.addEventListener("click", () => {
    map.flyTo([tree.lat, tree.lon], 16);
  });

  list.prepend(li);
}

function playSuccessSound() {
  // Using a subtle visual feedback since sound can be intrusive
  // But we could add a small beep or nature sound here if requested
  const plantBtn = document.getElementById("plant-btn");
  plantBtn.innerText = "PLANTED! 🌲";
  plantBtn.style.background = "#2c3e50";

  setTimeout(() => {
    plantBtn.innerText = "Plant Tree Here";
    plantBtn.style.background = "linear-gradient(135deg, #2d5a27, #8bc34a)";
  }, 2000);
}

// Add a helper class for marker animation in CSS
const style = document.createElement("style");
style.textContent = `
    .animate-pop {
        animation: pop-in 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
`;
document.head.appendChild(style);
