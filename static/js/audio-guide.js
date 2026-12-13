(function () {
  var audioGuide = document.querySelector("[data-audio-slug]");
  if (!audioGuide) return;

  var languageSelect = audioGuide.querySelector("[data-audio-language]");
  var playButton = audioGuide.querySelector("[data-audio-play]");
  var stopButton = audioGuide.querySelector("[data-audio-stop]");
  var status = audioGuide.querySelector("[data-audio-status]");
  var currentUtterance = null;
  var voiceLanguage = {
    en: "en-IN",
    kn: "kn-IN",
    hi: "hi-IN",
    te: "te-IN",
    ta: "ta-IN"
  };

  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
    playButton.disabled = true;
    status.textContent = status.dataset.unavailable || "Audio playback is not supported in this browser.";
    return;
  }

  function stopAudio() {
    window.speechSynthesis.cancel();
    currentUtterance = null;
    stopButton.disabled = true;
    playButton.disabled = false;
  }

  playButton.addEventListener("click", function () {
    var language = languageSelect.value;
    playButton.disabled = true;
    status.textContent = status.dataset.loading || "Preparing audio guide…";
    fetch("/audio-guide/" + encodeURIComponent(audioGuide.dataset.audioSlug) + "/" + encodeURIComponent(language))
      .then(function (response) {
        if (!response.ok) throw new Error(status.dataset.failed || "Audio guide text could not be loaded.");
        return response.json();
      })
      .then(function (data) {
        if (!data.text) throw new Error(status.dataset.failed || "No audio guide text is available.");
        window.speechSynthesis.cancel();
        currentUtterance = new SpeechSynthesisUtterance(data.text);
        currentUtterance.lang = voiceLanguage[language] || "en-IN";
        currentUtterance.rate = 0.92;
        currentUtterance.onstart = function () {
          status.textContent = status.dataset.playing || "Audio guide is playing.";
          stopButton.disabled = false;
        };
        currentUtterance.onend = stopAudio;
        currentUtterance.onerror = function (event) {
          stopAudio();
          console.warn("Audio guide playback failed.", event);
          status.textContent = status.dataset.failed || "Audio playback failed. Check that your browser has a voice for this language.";
        };
        window.speechSynthesis.speak(currentUtterance);
      })
      .catch(function (error) {
        playButton.disabled = false;
        status.textContent = error.message;
      });
  });

  stopButton.addEventListener("click", stopAudio);
  languageSelect.addEventListener("change", stopAudio);
  window.addEventListener("pagehide", stopAudio);
})();
