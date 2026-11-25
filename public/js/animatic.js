// Interactive 9:16 Karaoke Animatic Preview Player (inspired by viral Indonesian 3D explainer format)
// Plays scene-by-scene with smooth Ken Burns camera motion, center-bottom white/yellow
// word-by-word karaoke subtitles, SFX cue tags, and optional Web Speech voiceover.

class AnimaticPlayer {
  constructor() {
    this.timer = null;
    this.playing = false;
    this.ttsEnabled = false;
    this.item = null;
    this.sceneIdx = 0;
    this.wordIdx = 0;
    this.words = [];
    this.mountEl = null;
  }

  stop() {
    this.playing = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {}
    this._syncControls();
  }

  mount(container, item) {
    if (this.item?.id !== item?.id) {
      this.stop();
      this.item = item;
      this.sceneIdx = 0;
      this.wordIdx = 0;
    }
    this.mountEl = container;
    this._loadScene(this.sceneIdx, false);
  }

  togglePlay(item) {
    if (item && this.item?.id !== item.id) {
      this.stop();
      this.item = item;
      this.sceneIdx = 0;
      this.wordIdx = 0;
    }
    if (this.playing) {
      this.stop();
      return;
    }
    const scenes = this.item?.animationPack?.scenes || [];
    if (!scenes.length) return;
    this.playing = true;
    this._loadScene(this.sceneIdx, true);
    this._syncControls();

    this.timer = setInterval(() => {
      if (!this.playing) return;
      this.wordIdx++;
      if (this.wordIdx >= this.words.length) {
        this.sceneIdx = (this.sceneIdx + 1) % scenes.length;
        this._loadScene(this.sceneIdx, true);
      } else {
        this._renderKaraokeWindow();
      }
    }, 340);
  }

  jumpScene(idx) {
    const scenes = this.item?.animationPack?.scenes || [];
    if (!scenes.length) return;
    this.sceneIdx = ((idx % scenes.length) + scenes.length) % scenes.length;
    this._loadScene(this.sceneIdx, this.playing);
  }

  toggleTts() {
    this.ttsEnabled = !this.ttsEnabled;
    if (!this.ttsEnabled) {
      try { window.speechSynthesis?.cancel(); } catch {}
    } else if (this.playing) {
      this._speakCurrent();
    }
    this._syncControls();
  }

  _loadScene(idx, speak) {
    const scenes = this.item?.animationPack?.scenes || [];
    const sc = scenes[idx];
    if (!sc || !this.mountEl) return;

    const cleanVo = String(sc.vo || '').replace(/^["“]|["”]$/g, '').trim();
    this.words = cleanVo.split(/\s+/).filter(Boolean);
    this.wordIdx = 0;

    const stage = this.mountEl.querySelector('[data-animatic-stage]');
    const sceneTag = this.mountEl.querySelector('[data-animatic-scene-tag]');
    const shotText = this.mountEl.querySelector('[data-animatic-shot]');
    const sfxText = this.mountEl.querySelector('[data-animatic-sfx]');
    const progressEl = this.mountEl.querySelector('[data-animatic-progress]');

    if (stage) {
      stage.style.background = sc.bgGradient || 'linear-gradient(160deg, #1E3A5F 0%, #2D6A54 55%, #E8D5B7 100%)';
      stage.classList.remove('ken-a', 'ken-b');
      void stage.offsetWidth;
      stage.classList.add(idx % 2 === 0 ? 'ken-a' : 'ken-b');
    }
    if (sceneTag) sceneTag.textContent = `Scene ${sc.no} • ${sc.time}`;
    if (shotText) shotText.textContent = sc.shot;
    if (sfxText) sfxText.textContent = `SFX: ${sc.sfx}`;
    if (progressEl) {
      progressEl.innerHTML = scenes
        .map(
          (_, i) =>
            `<button type="button" class="animatic-seg ${i === idx ? 'active' : i < idx ? 'done' : ''}" data-animatic-jump="${i}" aria-label="Scene ${i + 1}"></button>`
        )
        .join('');
    }

    this._renderKaraokeWindow();
    if (speak && this.ttsEnabled) this._speakCurrent();
  }

  _renderKaraokeWindow() {
    if (!this.mountEl) return;
    const capEl = this.mountEl.querySelector('[data-animatic-caption]');
    if (!capEl) return;
    if (!this.words.length) {
      capEl.innerHTML = '';
      return;
    }
    // Display 3-word karaoke window with active word highlighted in crisp yellow (Mina Padi style!)
    const windowSize = 3;
    const chunkStart = Math.floor(this.wordIdx / windowSize) * windowSize;
    const slice = this.words.slice(chunkStart, chunkStart + windowSize);
    capEl.innerHTML = slice
      .map((w, i) => {
        const isCurrent = chunkStart + i === this.wordIdx;
        return `<span class="karaoke-word ${isCurrent ? 'active' : ''}">${w.replace(/</g, '&lt;')}</span>`;
      })
      .join(' ');
  }

  _speakCurrent() {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const sc = this.item?.animationPack?.scenes?.[this.sceneIdx];
      if (!sc?.vo) return;
      const utter = new SpeechSynthesisUtterance(String(sc.vo).replace(/^["“]|["”]$/g, ''));
      utter.lang = 'id-ID';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    } catch {}
  }

  _syncControls() {
    if (!this.mountEl) return;
    const playBtn = this.mountEl.querySelector('[data-animatic-play]');
    const ttsBtn = this.mountEl.querySelector('[data-animatic-tts]');
    if (playBtn) {
      playBtn.textContent = this.playing ? 'Pause Preview' : 'Play Preview 9:16';
    }
    if (ttsBtn) {
      ttsBtn.textContent = this.ttsEnabled ? 'Suara VO: ON' : 'Suara VO: OFF';
      ttsBtn.classList.toggle('btn-sage', this.ttsEnabled);
      ttsBtn.classList.toggle('btn-secondary', !this.ttsEnabled);
    }
  }
}

export const animaticPlayer = new AnimaticPlayer();
