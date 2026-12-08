/* ==========================================================================
   THE SHRITI ISSUE — Soundtrack Player, Shared Mini-Pill & Web Audio Visualizer
   ========================================================================== */

(function () {
  "use strict";

  const STATE_KEY = "shriti_audio_state_v1";

  const TRACKS = [
    {
      num: "01",
      src: "assets/music/song1.mp3",
      defaultTitle: "[Track 01 Title Placeholder]",
      defaultArtist: "[Artist Name Placeholder]",
      synthNotes: [261.63, 329.63, 392.0, 493.88] /* Cmaj7 */
    },
    {
      num: "02",
      src: "assets/music/song2.mp3",
      defaultTitle: "[Track 02 Title Placeholder]",
      defaultArtist: "[Artist Name Placeholder]",
      synthNotes: [220.0, 261.63, 329.63, 392.0] /* Am7 */
    },
    {
      num: "03",
      src: "assets/music/song3.mp3",
      defaultTitle: "[Track 03 Title Placeholder]",
      defaultArtist: "[Artist Name Placeholder]",
      synthNotes: [174.61, 220.0, 261.63, 329.63] /* Fmaj7 */
    }
  ];

  function loadState() {
    try {
      const raw = sessionStorage.getItem(STATE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {
      /* Ignore */
    }
    return { trackIndex: 0, currentTime: 0, volume: 0.78, muted: false, wasPlaying: false };
  }

  function saveState(state) {
    try {
      sessionStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch (_) {
      /* Ignore */
    }
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  /* Single shared HTMLAudioElement instance so tracks never overlap */
  const audio = new Audio();
  audio.preload = "metadata";

  let state = loadState();
  let audioCtx = null;
  let analyser = null;
  let mediaSourceConnected = false;
  let mediaSourceFailed = false;
  let isSynthMode = false;
  let synthGain = null;
  let synthOscs = [];
  let synthTimer = null;
  let synthElapsed = 0;
  const SYNTH_DURATION = 24;

  let fileMissing = false;
  let zeroEnergyFrames = 0;

  function ensureWebAudio() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    if (!audioCtx) {
      audioCtx = new AudioCtx();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    if (!mediaSourceConnected && !mediaSourceFailed) {
      if (window.location.protocol === "file:") {
        /* Avoid Chrome/Edge silencing local file:// <audio> via null-origin MediaElementAudioSourceNode */
        mediaSourceFailed = true;
      } else {
        try {
          const srcNode = audioCtx.createMediaElementSource(audio);
          srcNode.connect(analyser);
          analyser.connect(audioCtx.destination);
          mediaSourceConnected = true;
        } catch (_) {
          mediaSourceFailed = true;
        }
      }
    }
    return true;
  }

  function stopSynth() {
    if (synthTimer) {
      clearInterval(synthTimer);
      synthTimer = null;
    }
    synthOscs.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch (_) {
        /* Ignore */
      }
    });
    synthOscs = [];
    if (synthGain) {
      try {
        synthGain.disconnect();
      } catch (_) {
        /* Ignore */
      }
      synthGain = null;
    }
    isSynthMode = false;
  }

  function startSynth() {
    audio.pause();
    stopSynth();
    if (!ensureWebAudio()) return;

    isSynthMode = true;
    const track = TRACKS[state.trackIndex];
    synthGain = audioCtx.createGain();
    const vol = state.muted ? 0 : state.volume * 0.11;
    synthGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    synthGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), audioCtx.currentTime + 0.5);

    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 950;

    synthGain.connect(filter);
    filter.connect(analyser);
    analyser.connect(audioCtx.destination);

    synthOscs = track.synthNotes.map((freq, idx) => {
      const osc = audioCtx.createOscillator();
      osc.type = idx % 2 === 0 ? "sine" : "triangle";
      osc.frequency.value = freq;
      osc.connect(synthGain);
      osc.start();
      return osc;
    });

    synthTimer = window.setInterval(() => {
      synthElapsed += 0.25;
      if (synthElapsed >= SYNTH_DURATION) {
        synthElapsed = 0;
      }
      updateUI();
    }, 250);

    updateUI();
  }

  function loadTrack(idx, autoResume) {
    state.trackIndex = ((idx % TRACKS.length) + TRACKS.length) % TRACKS.length;
    fileMissing = false;
    zeroEnergyFrames = 0;
    stopSynth();

    audio.pause();
    audio.src = TRACKS[state.trackIndex].src;
    audio.volume = state.volume;
    audio.muted = state.muted;
    audio.load();

    if (autoResume) {
      playCurrentTrack();
    } else {
      saveState(state);
      updateUI();
    }
  }

  function playCurrentTrack() {
    stopSynth();
    ensureWebAudio();

    if (fileMissing) {
      startSynth();
      return;
    }

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          state.wasPlaying = true;
          saveState(state);
          updateUI();
        })
        .catch(() => {
          updateUI();
        });
    } else {
      state.wasPlaying = true;
      saveState(state);
      updateUI();
    }
  }

  function pauseCurrentTrack() {
    if (isSynthMode) {
      stopSynth();
    }
    audio.pause();
    state.wasPlaying = false;
    state.currentTime = audio.currentTime || 0;
    saveState(state);
    updateUI();
  }

  function isAnythingPlaying() {
    return isSynthMode || (!audio.paused && !audio.ended);
  }

  function togglePlayPause() {
    if (isAnythingPlaying()) {
      pauseCurrentTrack();
    } else {
      playCurrentTrack();
    }
  }

  /* ------------------------------------------------------------------------
     UI References & Updates (Works on Page 6 Full Deck + All Pages Mini-Pill)
     ------------------------------------------------------------------------ */
  let deckEls = null;
  let miniPill = null;
  let miniLabel = null;

  function getTrackTitleFromDOM(index) {
    const row = document.querySelector(`.track-row[data-track-index="${index}"] .track-row-title`);
    if (row) return row.textContent.trim();
    return `Track ${TRACKS[index].num}`;
  }

  function getTrackArtistFromDOM(index) {
    const row = document.querySelector(`.track-row[data-track-index="${index}"] .track-row-artist`);
    if (row) return row.textContent.trim();
    return TRACKS[index].defaultArtist;
  }

  function updateUI() {
    const playing = isAnythingPlaying();
    const track = TRACKS[state.trackIndex];

    if (miniPill) {
      miniPill.classList.toggle("is-playing", playing);
      if (miniLabel) {
        if (playing) {
          miniLabel.textContent = `Playing · Track ${track.num}`;
        } else if (state.wasPlaying) {
          miniLabel.textContent = `Resume · Track ${track.num}`;
        } else {
          miniLabel.textContent = `Soundtrack`;
        }
      }
    }

    if (!deckEls) return;

    deckEls.playBtn.textContent = playing ? "Pause" : "Play";
    deckEls.playBtn.setAttribute("aria-pressed", playing ? "true" : "false");
    deckEls.vinyl.classList.toggle("is-spinning", playing);

    deckEls.nowNum.textContent = `TRACK ${track.num} OF 03${isSynthMode ? " · STUDIO SYNTH PREVIEW" : ""}`;
    deckEls.nowTitle.textContent = getTrackTitleFromDOM(state.trackIndex);
    deckEls.nowArtist.textContent = getTrackArtistFromDOM(state.trackIndex);

    deckEls.trackRows.forEach((row) => {
      const idx = parseInt(row.getAttribute("data-track-index"), 10);
      row.classList.toggle("is-active", idx === state.trackIndex);
    });

    const cur = isSynthMode ? synthElapsed : audio.currentTime || 0;
    const dur = isSynthMode ? SYNTH_DURATION : audio.duration;
    deckEls.currentTimeEl.textContent = formatTime(cur);
    deckEls.durationEl.textContent = Number.isFinite(dur) && dur > 0 ? formatTime(dur) : "00:00";

    const pct = Number.isFinite(dur) && dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
    deckEls.progressFill.style.width = `${pct.toFixed(2)}%`;

    deckEls.muteBtn.textContent = state.muted || state.volume === 0 ? "Unmute" : "Mute";
    deckEls.volumeSlider.value = String(state.muted ? 0 : Math.round(state.volume * 100));

    if (fileMissing) {
      deckEls.statusText.textContent = `Audio file missing (${track.src}). Place your MP3 in assets/music/ or use the built-in Studio Synth Preview.`;
      deckEls.synthBtn.hidden = false;
    } else if (isSynthMode) {
      deckEls.statusText.textContent = `Playing Studio Synth Preview (replace ${track.src} with your chosen MP3 anytime).`;
      deckEls.synthBtn.textContent = "Stop Synth Preview";
      deckEls.synthBtn.hidden = false;
    } else if (playing && zeroEnergyFrames > 28) {
      deckEls.statusText.textContent = `Placeholder MP3 active (${track.src}). Replace with your MP3 or try Studio Synth Preview to hear live harmonies.`;
      deckEls.synthBtn.textContent = "Play Studio Synth Preview";
      deckEls.synthBtn.hidden = false;
    } else {
      deckEls.statusText.textContent = `Loaded: ${track.src} · Ready in listening room.`;
      deckEls.synthBtn.textContent = "Play Studio Synth Preview";
      deckEls.synthBtn.hidden = false;
    }
  }

  /* ------------------------------------------------------------------------
     Web Audio API Canvas Visualizer Loop (Page 6)
     ------------------------------------------------------------------------ */
  function startVisualizerLoop(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const bars = 40;
    const freqData = new Uint8Array(64);
    let phase = 0;

    function draw() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const w = Math.floor(rect.width * dpr);
        const h = Math.floor(rect.height * dpr);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
      }

      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      const playing = isAnythingPlaying();
      let hasLiveEnergy = false;

      if (analyser && playing) {
        analyser.getByteFrequencyData(freqData);
        let sum = 0;
        for (let i = 0; i < freqData.length; i++) sum += freqData[i];
        if (sum > 8) {
          hasLiveEnergy = true;
          zeroEnergyFrames = 0;
        } else {
          zeroEnergyFrames += 1;
          if (zeroEnergyFrames === 30) updateUI();
        }
      }

      if (playing) phase += 0.045;

      const gap = W / bars;
      const barW = Math.max(2, gap * 0.56);

      for (let i = 0; i < bars; i++) {
        let ratio = 0.08;
        if (hasLiveEnergy) {
          const bin = Math.min(freqData.length - 1, Math.floor((i / bars) * (freqData.length * 0.72)));
          ratio = Math.max(0.08, freqData[bin] / 255);
        } else if (playing) {
          /* Gentle harmonic fallback when silent placeholder MP3 or file:// CORS restriction is active */
          const wave = Math.sin(phase + i * 0.34) * 0.5 + 0.5;
          const wave2 = Math.cos(phase * 0.7 - i * 0.19) * 0.5 + 0.5;
          ratio = 0.12 + wave * wave2 * 0.34;
        }

        const barH = Math.max(4, ratio * (H * 0.78));
        const x = i * gap + (gap - barW) / 2;
        const y = H - barH - H * 0.1;

        ctx.fillStyle = i % 3 === 0 ? "#E6C7C9" : "#B87D84";
        ctx.fillRect(x, y, barW, barH);
      }

      requestAnimationFrame(draw);
    }

    requestAnimationFrame(draw);
  }

  /* ------------------------------------------------------------------------
     Initialization
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    miniPill = document.getElementById("miniAudioPill");
    miniLabel = document.getElementById("miniAudioLabel");

    audio.src = TRACKS[state.trackIndex].src;
    audio.volume = state.volume;
    audio.muted = state.muted;

    if (miniPill) {
      miniPill.addEventListener("click", () => {
        if (document.getElementById("soundtrackDeck")) {
          togglePlayPause();
        } else {
          /* On other pages: toggle playback cleanly from mini-pill */
          if (isAnythingPlaying()) {
            pauseCurrentTrack();
          } else {
            if (state.currentTime > 0) {
              audio.addEventListener(
                "loadedmetadata",
                () => {
                  try {
                    if (state.currentTime < audio.duration) audio.currentTime = state.currentTime;
                  } catch (_) {}
                },
                { once: true }
              );
            }
            playCurrentTrack();
          }
        }
      });
    }

    audio.addEventListener("loadedmetadata", () => {
      if (state.currentTime > 0 && state.currentTime < audio.duration) {
        try {
          audio.currentTime = state.currentTime;
        } catch (_) {}
      }
      updateUI();
    });

    audio.addEventListener("timeupdate", () => {
      state.currentTime = audio.currentTime;
      saveState(state);
      updateUI();
    });

    audio.addEventListener("ended", () => {
      state.currentTime = 0;
      loadTrack(state.trackIndex + 1, true);
    });

    audio.addEventListener("error", () => {
      fileMissing = true;
      state.wasPlaying = false;
      saveState(state);
      updateUI();
    });

    const deck = document.getElementById("soundtrackDeck");
    if (deck) {
      deckEls = {
        playBtn: document.getElementById("audioPlayBtn"),
        prevBtn: document.getElementById("audioPrevBtn"),
        nextBtn: document.getElementById("audioNextBtn"),
        muteBtn: document.getElementById("audioMuteBtn"),
        volumeSlider: document.getElementById("audioVolumeSlider"),
        progressTrack: document.getElementById("audioProgressTrack"),
        progressFill: document.getElementById("audioProgressFill"),
        currentTimeEl: document.getElementById("audioCurrentTime"),
        durationEl: document.getElementById("audioDuration"),
        nowNum: document.getElementById("deckNowNum"),
        nowTitle: document.getElementById("deckNowTitle"),
        nowArtist: document.getElementById("deckNowArtist"),
        vinyl: document.getElementById("vinylEmblem"),
        statusText: document.getElementById("audioStatusText"),
        synthBtn: document.getElementById("synthPreviewBtn"),
        trackRows: Array.from(document.querySelectorAll(".track-row"))
      };

      deckEls.playBtn.addEventListener("click", togglePlayPause);
      deckEls.prevBtn.addEventListener("click", () => {
        const shouldPlay = isAnythingPlaying();
        state.currentTime = 0;
        loadTrack(state.trackIndex - 1, shouldPlay);
      });
      deckEls.nextBtn.addEventListener("click", () => {
        const shouldPlay = isAnythingPlaying();
        state.currentTime = 0;
        loadTrack(state.trackIndex + 1, shouldPlay);
      });

      deckEls.trackRows.forEach((row) => {
        row.addEventListener("click", (e) => {
          if (e.target && e.target.isContentEditable) return;
          const idx = parseInt(row.getAttribute("data-track-index"), 10);
          if (idx === state.trackIndex) {
            togglePlayPause();
          } else {
            state.currentTime = 0;
            loadTrack(idx, true);
          }
        });
      });

      deckEls.muteBtn.addEventListener("click", () => {
        state.muted = !state.muted;
        audio.muted = state.muted;
        if (synthGain && audioCtx) {
          synthGain.gain.setTargetAtTime(
            state.muted ? 0.0001 : Math.max(0.0001, state.volume * 0.11),
            audioCtx.currentTime,
            0.05
          );
        }
        saveState(state);
        updateUI();
      });

      deckEls.volumeSlider.addEventListener("input", () => {
        const v = Math.max(0, Math.min(1, Number(deckEls.volumeSlider.value) / 100));
        state.volume = v;
        state.muted = v === 0;
        audio.volume = v;
        audio.muted = state.muted;
        if (synthGain && audioCtx) {
          synthGain.gain.setTargetAtTime(
            state.muted ? 0.0001 : Math.max(0.0001, v * 0.11),
            audioCtx.currentTime,
            0.05
          );
        }
        saveState(state);
        updateUI();
      });

      /* Progress bar click & drag seeking */
      let seeking = false;
      const seekToClientX = (clientX) => {
        const rect = deckEls.progressTrack.getBoundingClientRect();
        if (rect.width <= 0) return;
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        if (isSynthMode) {
          synthElapsed = ratio * SYNTH_DURATION;
          updateUI();
        } else if (Number.isFinite(audio.duration) && audio.duration > 0) {
          audio.currentTime = ratio * audio.duration;
          state.currentTime = audio.currentTime;
          saveState(state);
          updateUI();
        }
      };

      deckEls.progressTrack.addEventListener("pointerdown", (e) => {
        seeking = true;
        deckEls.progressTrack.setPointerCapture(e.pointerId);
        seekToClientX(e.clientX);
      });
      deckEls.progressTrack.addEventListener("pointermove", (e) => {
        if (seeking) seekToClientX(e.clientX);
      });
      deckEls.progressTrack.addEventListener("pointerup", () => {
        seeking = false;
      });

      deckEls.synthBtn.addEventListener("click", () => {
        if (isSynthMode) {
          stopSynth();
          updateUI();
        } else {
          startSynth();
        }
      });

      const canvas = document.getElementById("audioVisualizer");
      if (canvas) startVisualizerLoop(canvas);
    }

    updateUI();
  });
})();
