(function () {
  var mapElement = document.getElementById("heritage-map");
  if (mapElement && window.L) {
    var places;
    var mapCopy;
    try {
      places = JSON.parse(mapElement.dataset.places);
      mapCopy = JSON.parse(mapElement.dataset.mapCopy || "{}");
    } catch (error) {
      console.error("Could not read the map page data.", error);
      return;
    }

    var map = L.map(mapElement, { scrollWheelZoom: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map);

    var placesById = {};
    var markers = {};
    var markerPoints = [];
    var userLocation = null;
    var userMarker = null;
    var routeLine = null;
    var routeRequest = 0;
    var activeFilter = "all";
    var search = document.getElementById("map-search");
    var status = document.getElementById("map-status");
    var directionsLink = document.getElementById("map-directions-link");

    function copy(key, values) {
      var value = mapCopy[key] || key;
      Object.keys(values || {}).forEach(function (name) {
        value = value.replace("{" + name + "}", String(values[name]));
      });
      return value;
    }

    function coordinatesFor(place) {
      if (place.latitude === null || place.longitude === null ||
          place.latitude === undefined || place.longitude === undefined) {
        return null;
      }
      var latitude = Number(place.latitude);
      var longitude = Number(place.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
          latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
        return null;
      }
      return { latitude: latitude, longitude: longitude };
    }

    function categoryFor(category) {
      var normalized = String(category || "").toLocaleLowerCase();
      if (normalized.indexOf("nature") !== -1 || normalized.indexOf("outdoor") !== -1) return "nature";
      if (normalized.indexOf("history") !== -1 || normalized.indexOf("industrial") !== -1) return "history";
      return "temple";
    }

    function placeDirectionsUrl(place) {
      var coordinates = coordinatesFor(place);
      var query = coordinates
        ? coordinates.latitude + "," + coordinates.longitude
        : [place.name, place.location, "Kolar district, Karnataka"].filter(Boolean).join(", ");
      var params = new URLSearchParams({ api: "1", destination: query, travelmode: "driving" });
      return "https://www.google.com/maps/dir/?" + params.toString();
    }

    function popupFor(place) {
      var photo = Array.isArray(place.photos) && place.photos.length ? place.photos[0] : null;
      var photoMarkup = photo
        ? '<img class="popup-photo" src="' + escapeHtml(photo.url) + '" alt="' + escapeHtml(photo.alt || place.name) + '" loading="lazy">'
        : "";
      var photoCredit = photo
        ? '<small class="popup-credit">' +
          (photo.illustrative ? escapeHtml(copy("illustrative")) : "") +
          escapeHtml(copy("photo")) + escapeHtml(photo.credit || "Source linked") +
          ' · <a href="' + escapeHtml(photo.source || "#") + '" target="_blank" rel="noopener noreferrer">' +
          escapeHtml(photo.license || "Source") + "</a></small>"
        : "";
      var precisionNotice = place.coordinate_precision === "locality"
        ? '<p class="popup-notice">' + escapeHtml(copy("localityNotice")) + "</p>"
        : "";
      var coordinateSource = place.coordinate_source
        ? '<a class="popup-source" href="' + escapeHtml(place.coordinate_source) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(copy("mapPointSource")) + " ↗</a>"
        : "";
      var detailsLabel = copy("details");
      var directionsLabel = copy("directions");
      return photoMarkup +
        '<div class="popup-title">' + escapeHtml(place.name) + "</div>" +
        '<div class="popup-category">' + escapeHtml(place.category) + " · " + escapeHtml(place.location) + "</div>" +
        precisionNotice + photoCredit +
        '<div class="popup-links"><a class="popup-link" href="/places/' + encodeURIComponent(place.slug) + '">' + escapeHtml(detailsLabel) + "</a>" +
        '<a class="popup-link" href="' + escapeHtml(placeDirectionsUrl(place)) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(directionsLabel) + " ↗</a></div>" +
        coordinateSource;
    }

    places.forEach(function (place) {
      placesById[String(place.id)] = place;
      var coordinates = coordinatesFor(place);
      if (!coordinates) return;

      var kind = place.category_key || categoryFor(place.category);
      var precisionClass = place.coordinate_precision === "locality" ? " is-locality" : "";
      var icon = L.divIcon({
        className: "pastscape-marker pastscape-marker-" + kind + precisionClass,
        html: "<span>" + (kind === "temple" ? "T" : kind === "history" ? "H" : "N") + "</span>",
        iconSize: [32, 38],
        iconAnchor: [16, 34],
        popupAnchor: [0, -31]
      });
      var marker = L.marker([coordinates.latitude, coordinates.longitude], { icon: icon }).addTo(map);
      marker.bindPopup(popupFor(place), { maxWidth: 270 });
      marker.placeId = String(place.id);
      markers[String(place.id)] = marker;
      markerPoints.push([coordinates.latitude, coordinates.longitude]);
    });

    if (markerPoints.length > 1) {
      map.fitBounds(markerPoints, { padding: [38, 38], maxZoom: 11 });
    } else if (markerPoints.length === 1) {
      map.setView(markerPoints[0], 10);
    } else {
      map.setView([13.1, 78.2], 9);
    }

    function visiblePlace(place) {
      var row = document.querySelector('.map-place-row[data-place-id="' + String(place.id) + '"]');
      if (!row) return false;
      var searchMatches = !search || row.textContent.toLocaleLowerCase().indexOf(search.value.trim().toLocaleLowerCase()) !== -1;
      var categoryMatches = activeFilter === "all" || (place.category_key || categoryFor(place.category)) === activeFilter;
      return searchMatches && categoryMatches;
    }

    function refreshVisiblePlaces() {
      var visibleCount = 0;
      places.forEach(function (place) {
        var row = document.querySelector('.map-place-row[data-place-id="' + String(place.id) + '"]');
        var isVisible = visiblePlace(place);
        if (row) row.hidden = !isVisible;
        if (isVisible) visibleCount += 1;
        var marker = markers[String(place.id)];
        if (!marker) return;
        if (isVisible && !map.hasLayer(marker)) marker.addTo(map);
        if (!isVisible && map.hasLayer(marker)) map.removeLayer(marker);
      });
      var count = document.getElementById("map-count");
      if (count) count.textContent = visibleCount + " " + copy(visibleCount === 1 ? "place" : "places");
    }

    document.querySelectorAll(".map-place-item").forEach(function (button) {
      button.addEventListener("click", function () {
        var place = placesById[button.dataset.placeId];
        var marker = markers[button.dataset.placeId];
        document.querySelectorAll(".map-place-item").forEach(function (item) {
          item.classList.toggle("is-active", item === button);
        });
        if (!place) return;
        if (!marker) {
          if (directionsLink) {
            directionsLink.href = placeDirectionsUrl(place);
            directionsLink.textContent = copy("openDirections") + " · " + place.name + " ↗";
            directionsLink.hidden = false;
          }
          if (status) {
            status.textContent = copy("noPoint", { name: place.name });
          }
          return;
        }
        map.flyTo(marker.getLatLng(), 14, { duration: 0.6 });
        marker.openPopup();
      });
    });

    if (search) search.addEventListener("input", refreshVisiblePlaces);
    document.querySelectorAll(".map-filter").forEach(function (button) {
      button.addEventListener("click", function () {
        activeFilter = button.dataset.mapFilter;
        document.querySelectorAll(".map-filter").forEach(function (filterButton) {
          var selected = filterButton === button;
          filterButton.classList.toggle("is-active", selected);
          filterButton.setAttribute("aria-pressed", selected ? "true" : "false");
        });
        refreshVisiblePlaces();
      });
    });

    function selectedPlaces() {
      return Array.prototype.map.call(
        document.querySelectorAll("[data-route-id]:checked"),
        function (checkbox) { return placesById[checkbox.dataset.routeId]; }
      ).filter(Boolean);
    }

    function updateSelectionCount() {
      var count = selectedPlaces().length;
      var countElement = document.getElementById("route-selection-count");
      if (countElement) countElement.textContent = "(" + count + ")";
    }

    document.querySelectorAll("[data-route-id]").forEach(function (checkbox) {
      checkbox.addEventListener("change", updateSelectionCount);
    });

    function haversineDistance(first, second) {
      var radians = Math.PI / 180;
      var lat1 = first.latitude * radians;
      var lat2 = second.latitude * radians;
      var deltaLat = (second.latitude - first.latitude) * radians;
      var deltaLng = (second.longitude - first.longitude) * radians;
      var value = Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
        Math.cos(lat1) * Math.cos(lat2) *
        Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
      return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
    }

    function formatDistance(kilometres) {
      return kilometres < 1
        ? Math.round(kilometres * 1000) + " m"
        : kilometres.toFixed(1) + " km";
    }

    function updateUserDistances() {
      document.querySelectorAll("[data-distance-for]").forEach(function (element) {
        if (!userLocation) {
          element.textContent = "";
          return;
        }
        var place = placesById[element.dataset.distanceFor];
        var coordinates = place && coordinatesFor(place);
        element.textContent = coordinates
          ? copy("locationDistance", {
            distance: formatDistance(haversineDistance(userLocation, coordinates))
          })
          : copy("distanceUnavailable");
      });
    }

    var locateButton = document.getElementById("locate-me");
    if (locateButton) {
      locateButton.addEventListener("click", function () {
        if (!navigator.geolocation) {
          if (status) status.textContent = copy("noLocationSupport");
          return;
        }
        locateButton.disabled = true;
        if (status) status.textContent = copy("requestingLocation");
        navigator.geolocation.getCurrentPosition(function (position) {
          userLocation = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          };
          if (userMarker) map.removeLayer(userMarker);
          userMarker = L.circleMarker([userLocation.latitude, userLocation.longitude], {
            radius: 8,
            color: "#183c32",
            weight: 3,
            fillColor: "#dfc28c",
            fillOpacity: 1
          }).addTo(map).bindPopup(escapeHtml(copy("yourLocation")));
          map.flyTo([userLocation.latitude, userLocation.longitude], 11, { duration: 0.7 });
          updateUserDistances();
          locateButton.disabled = false;
          if (status) status.textContent = copy("locationSuccess");
        }, function (error) {
          locateButton.disabled = false;
          if (!status) return;
          if (error.code === error.PERMISSION_DENIED) {
            status.textContent = copy("permissionDenied");
          } else if (error.code === error.POSITION_UNAVAILABLE) {
            status.textContent = copy("positionUnavailable");
          } else {
            status.textContent = copy("locationTimeout");
          }
        }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 });
      });
    }

    var planButton = document.getElementById("plan-route");
    if (planButton) {
      planButton.addEventListener("click", function () {
        var selected = selectedPlaces();
        if (!selected.length) {
          if (status) status.textContent = copy("noSelection");
          if (directionsLink) directionsLink.hidden = true;
          return;
        }
        var destination = selected[selected.length - 1];
        var waypoints = selected.slice(0, -1).map(function (place) {
          return [place.name, place.location, "Kolar district, Karnataka"].filter(Boolean).join(", ");
        });
        var params = new URLSearchParams({
          api: "1",
          destination: [destination.name, destination.location, "Kolar district, Karnataka"].filter(Boolean).join(", "),
          travelmode: "driving"
        });
        if (userLocation) params.set("origin", userLocation.latitude + "," + userLocation.longitude);
        if (waypoints.length) params.set("waypoints", waypoints.join("|"));
        if (directionsLink) {
          directionsLink.href = "https://www.google.com/maps/dir/?" + params.toString();
          directionsLink.textContent = copy("routeCount", { count: selected.length }) + " ↗";
          directionsLink.hidden = false;
        }

        var verified = selected.map(function (place) {
          var coordinates = coordinatesFor(place);
          return coordinates ? { place: place, coordinates: coordinates } : null;
        }).filter(Boolean);
        var missingCount = selected.length - verified.length;
        var straightLineKm = 0;
        for (var index = 1; index < verified.length; index += 1) {
          straightLineKm += haversineDistance(verified[index - 1].coordinates, verified[index].coordinates);
        }
        routeRequest += 1;
        var currentRequest = routeRequest;
        if (routeLine) {
          map.removeLayer(routeLine);
          routeLine = null;
        }

        if (verified.length < 2) {
          if (status) {
            status.textContent = copy("directionsReady", { count: selected.length }) +
              (missingCount ? copy("unlocatedStops", { count: missingCount }) : "");
          }
          return;
        }

        var routeCoordinates = verified.map(function (item) {
          return item.coordinates.longitude + "," + item.coordinates.latitude;
        }).join(";");
        var routeUrl = "https://router.project-osrm.org/route/v1/driving/" + routeCoordinates +
          "?overview=full&geometries=geojson&steps=false";
        if (status) {
          status.textContent = copy("routeLoading", {
            count: verified.length,
            distance: formatDistance(straightLineKm)
          }) + (missingCount ? copy("routeLoadingMissing", { count: missingCount }) : "");
        }
        fetch(routeUrl).then(function (response) {
          if (!response.ok) throw new Error(copy("routeHttpError", { status: response.status }));
          return response.json();
        }).then(function (result) {
          if (currentRequest !== routeRequest) return;
          if (result.code !== "Ok" || !result.routes || !result.routes.length) {
            throw new Error(result.message || copy("noDrivingRoute"));
          }
          routeLine = L.geoJSON(result.routes[0].geometry, {
            style: { color: "#183c32", weight: 5, opacity: 0.82 }
          }).addTo(map);
          map.fitBounds(routeLine.getBounds(), { padding: [40, 40] });
          if (status) {
            status.textContent = copy("routeShown", {
              count: verified.length,
              distance: formatDistance(straightLineKm)
            }) + (missingCount ? copy("routeShownMissing", { count: missingCount }) : "");
          }
        }).catch(function (error) {
          if (currentRequest !== routeRequest) return;
          console.warn("Could not load a route preview.", error);
          if (status) {
            status.textContent = copy("routeError", { error: error.message });
          }
        });
      });
    }

    var clearButton = document.getElementById("clear-route");
    if (clearButton) {
      clearButton.addEventListener("click", function () {
        document.querySelectorAll("[data-route-id]").forEach(function (checkbox) {
          checkbox.checked = false;
        });
        updateSelectionCount();
        routeRequest += 1;
        if (routeLine) {
          map.removeLayer(routeLine);
          routeLine = null;
        }
        if (directionsLink) directionsLink.hidden = true;
        if (status) status.textContent = copy("clearMessage");
      });
    }

    refreshVisiblePlaces();
    window.setTimeout(function () { map.invalidateSize(); }, 100);
  }

  var detailMapElement = document.getElementById("detail-map");
  if (detailMapElement && window.L) {
    var lat = Number(detailMapElement.dataset.lat);
    var lng = Number(detailMapElement.dataset.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      console.error("This place has invalid map coordinates.");
      return;
    }
    var detailMap = L.map(detailMapElement, { scrollWheelZoom: false }).setView([lat, lng], 14);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(detailMap);
    L.marker([lat, lng]).addTo(detailMap).bindPopup(escapeHtml(detailMapElement.dataset.name)).openPopup();
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
    });
  }
})();
