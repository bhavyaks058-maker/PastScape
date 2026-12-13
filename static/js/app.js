document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener("click", function (event) {
      var target = document.querySelector(link.getAttribute("href"));
      if (target) {
        event.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  var favoriteKey = "pastscape-favorites";
  var favorites = [];
  try {
    var stored = window.localStorage.getItem(favoriteKey);
    favorites = stored ? JSON.parse(stored) : [];
    if (!Array.isArray(favorites)) favorites = [];
  } catch (error) {
    console.warn("PastScape favorites are unavailable in this browser.", error);
    favorites = [];
  }

  function updateFavorites() {
    document.querySelectorAll("[data-favorite-slug]").forEach(function (button) {
      var isFavorite = favorites.indexOf(button.dataset.favoriteSlug) !== -1;
      button.setAttribute("aria-pressed", isFavorite ? "true" : "false");
      button.classList.toggle("is-favorite", isFavorite);
      if (button.dataset.favoriteRemove) {
        button.textContent = isFavorite ? button.dataset.favoriteRemove : button.dataset.favoriteAdd;
      }
    });

    document.querySelectorAll("[data-favorite-card]").forEach(function (card) {
      card.hidden = favorites.indexOf(card.dataset.favoriteCard) === -1;
    });

    var emptyState = document.querySelector("[data-favorites-empty]");
    if (emptyState) {
      emptyState.hidden = document.querySelectorAll("[data-favorite-card]:not([hidden])").length !== 0;
    }
  }

  document.querySelectorAll("[data-favorite-slug]").forEach(function (button) {
    button.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      var slug = button.dataset.favoriteSlug;
      var index = favorites.indexOf(slug);
      if (index === -1) favorites.push(slug);
      else favorites.splice(index, 1);
      try {
        window.localStorage.setItem(favoriteKey, JSON.stringify(favorites));
      } catch (error) {
        console.error("Could not save your PastScape favorites.", error);
      }
      updateFavorites();
    });
  });

  updateFavorites();
});
