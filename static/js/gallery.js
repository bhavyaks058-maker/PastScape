(function () {
  var lightbox = document.getElementById("gallery-lightbox");
  if (lightbox) {
    var image = lightbox.querySelector("[data-lightbox-image]");
    var caption = lightbox.querySelector("[data-lightbox-caption]");
    var lastTrigger = null;

    document.querySelectorAll("[data-lightbox-src]").forEach(function (trigger) {
      trigger.addEventListener("click", function () {
        lastTrigger = trigger;
        image.src = trigger.dataset.lightboxSrc;
        image.alt = trigger.dataset.lightboxAlt || "";
        caption.textContent = trigger.dataset.lightboxAlt || "";
        if (typeof lightbox.showModal === "function") lightbox.showModal();
        else lightbox.setAttribute("open", "");
      });
    });

    function closeLightbox() {
      if (typeof lightbox.close === "function" && lightbox.open) lightbox.close();
      else lightbox.removeAttribute("open");
      if (lastTrigger) lastTrigger.focus();
    }

    lightbox.querySelectorAll("[data-lightbox-close]").forEach(function (button) {
      button.addEventListener("click", closeLightbox);
    });
    lightbox.addEventListener("click", function (event) {
      if (event.target === lightbox) closeLightbox();
    });
    lightbox.addEventListener("close", function () {
      image.removeAttribute("src");
    });
  }

  document.querySelectorAll("[data-gallery-filter]").forEach(function (button) {
    button.addEventListener("click", function () {
      document.querySelectorAll("[data-gallery-filter]").forEach(function (item) {
        item.classList.toggle("is-active", item === button);
      });
      document.querySelectorAll(".gallery-item-categorized").forEach(function (item) {
        item.hidden = button.dataset.galleryFilter !== "all" &&
          item.dataset.galleryCategory !== button.dataset.galleryFilter;
      });
    });
  });

  document.querySelectorAll("[data-archive-filter]").forEach(function (button) {
    button.addEventListener("click", function () {
      document.querySelectorAll("[data-archive-filter]").forEach(function (item) {
        item.classList.toggle("is-active", item === button);
      });
      document.querySelectorAll(".archive-entry").forEach(function (item) {
        item.hidden = button.dataset.archiveFilter !== "all" &&
          item.dataset.archiveKind !== button.dataset.archiveFilter;
      });
    });
  });
})();
