/** Krátké, měkké zvuky syntetizované přes Web Audio – žádné soubory, žádné ostré tóny. */
export type SfxName =
  | 'place'
  | 'remove'
  | 'select'
  | 'collect'
  | 'success'
  | 'soft'
  | 'animal'
  | 'click'
  | 'jingle'
  | 'ding'
  | 'bump'
  | 'whoosh'
  | 'puff';

type Ctx = AudioContext;

/** 0,1 s ticha jako WAV – přepne iOS do režimu „přehrávání“, který ignoruje tichý přepínač. */
function silentWavUrl(): string {
  const rate = 8000;
  const samples = 800;
  const buf = new ArrayBuffer(44 + samples);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + samples, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true); // 8 bit
  str(36, 'data');
  v.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) v.setUint8(44 + i, 128); // ticho
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

export class Sfx {
  enabled = true;
  private ctx: Ctx | null = null;
  private silentAudio: HTMLAudioElement | null = null;
  /** Kdy se zvuk poprvé nepodařilo probudit (iPad po předčítání); 0 = běží. */
  private wakeAt = 0;

  /** Stav zvuku pro rodiče (diagnostika): running / suspended / interrupted / none. */
  get state(): string {
    return this.ctx ? `${this.ctx.state} @ ${this.ctx.sampleRate} Hz` : 'none';
  }

  private createCtx(): void {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.ctx.onstatechange = () => {
      if (this.ctx?.state === 'running') this.wakeAt = 0;
    };
  }

  /** Krátký neslyšitelný zvuk – „nakopne“ Web Audio na iOS (volat v gestu). */
  private kick(): void {
    if (!this.ctx) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.ctx.createBuffer(1, 1, 22050);
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {
      /* ignore */
    }
  }

  /**
   * Volat z uživatelského gesta (iOS). Lze volat opakovaně – obnoví zvuk
   * i po návratu aplikace z pozadí (stav „interrupted“).
   */
  unlock(): void {
    try {
      // Safari 17+: zvuk hry má hrát i při zapnutém tichém režimu (jako video).
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session && session.type !== 'playback') session.type = 'playback';
    } catch {
      /* ignore */
    }
    // Starší iOS: přehrání <audio> v gestu přepne zvukovou relaci na „playback“.
    try {
      if (!this.silentAudio) {
        this.silentAudio = new Audio(silentWavUrl());
        this.silentAudio.setAttribute('playsinline', '');
      }
      void this.silentAudio.play().catch(() => {});
    } catch {
      /* ignore */
    }

    if (!this.ctx || this.ctx.state === 'closed') this.createCtx();
    if (!this.ctx) return;
    this.resume();
    // Krátký neslyšitelný buffer – definitivně „probudí“ Web Audio na iOS.
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.ctx.createBuffer(1, 1, 22050);
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {
      /* ignore */
    }
  }

  // ------------------------------------------------------------- písnička
  // Samostatný <audio> přehrávač: na iOS se jednou odemkne v gestu (tlačítko „Hrát“)
  // a pak smí hrát kdykoli – i když Web Audio mezitím přerušil hlas (řeč).
  private songEl: HTMLAudioElement | null = null;
  private songOnEnd: (() => void) | null = null;
  /** iOS přehrání zablokoval – zkusí se znovu při nejbližším ťuknutí. */
  private songWaiting = false;
  /** Smí teď písnička hrát? (false = jakékoli rozbíhající se přehrání se hned zastaví) */
  private songWanted = false;

  /** Hraje písnička (ne tichý zvuk pro odemčení). */
  get songPlaying(): boolean {
    return !!this.songEl && !this.songEl.paused && !this.songEl.src.startsWith('blob:');
  }

  private songUrl = '';

  private ensureSong(url: string): HTMLAudioElement {
    if (!this.songEl) {
      const el = new Audio();
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      el.addEventListener('ended', () => {
        const cb = this.songOnEnd;
        this.songOnEnd = null;
        cb?.();
      });
      this.songEl = el;
    }
    this.songUrl = url;
    return this.songEl;
  }

  /**
   * Volat v gestu (tlačítko „Hrát“): odemkne přehrávač na iOS krátkým TICHÝM zvukem
   * a teprve pak do něj načte písničku – nic není slyšet.
   */
  preloadSong(url: string): void {
    const el = this.ensureSong(url);
    if (this.songWanted) return;
    try {
      el.src = silentWavUrl();
      void el
        .play()
        .then(() => {
          el.pause();
          if (!this.songWanted) {
            el.src = url;
            el.load();
          }
        })
        .catch(() => {
          if (!this.songWanted) el.src = url;
        });
    } catch {
      el.src = url;
    }
  }

  /** Zahraje písničku od začátku. Když ji iOS nedovolí, spustí se při dalším ťuknutí. */
  playSong(url: string, onEnd?: () => void): void {
    if (!this.enabled || this.songPlaying) return;
    const el = this.ensureSong(url);
    this.songOnEnd = onEnd ?? null;
    this.songWanted = true;
    // písnička místo tichého zvuku (když ještě není načtená)
    const full = new URL(this.songUrl, location.href).href;
    if (el.src !== full) el.src = full;
    try {
      el.currentTime = 0;
    } catch {
      /* ignore */
    }
    this.songWaiting = false;
    void el
      .play()
      .then(() => {
        // mezitím přišel pokyn „zastav“ (jiný svět, děti odešly) – nehrát
        if (!this.songWanted) el.pause();
      })
      .catch(() => {
        if (this.songWanted) this.songWaiting = true;
      });
  }

  /** Zastaví písničku (odchod od pódia, jiný svět, vypnuté zvuky). */
  stopSong(): void {
    this.songWanted = false;
    this.songWaiting = false;
    this.songOnEnd = null;
    // vždy pauza – i když se přehrávání teprve rozbíhá (paused je pak ještě true)
    this.songEl?.pause();
  }

  /** Volat při každém dotyku: když iOS zvuk mezitím uspal (pozadí, hovor), znovu ho odemkne. */
  wake(): void {
    // Jen probudit Web Audio (bez tichého <audio> přehrávače – ten by na iOS mohl zvuk hry
    // naopak přerušit). Plné odemčení dělá unlock() při „Hrát“.
    if (this.ctx && this.ctx.state !== 'running') {
      const now = performance.now();
      if (this.wakeAt && now - this.wakeAt > 600) {
        // iPad: po předčítání se Web Audio někdy „zasekne“ a resume() už nepomůže –
        // v dalším ťuknutí vytvoříme zvuk znovu (krátké tóny tím nic neztratí)
        const old = this.ctx;
        this.createCtx();
        void old.close().catch(() => {});
        this.wakeAt = 0;
      } else if (!this.wakeAt) {
        this.wakeAt = now;
      }
      this.resume();
      this.kick();
    }
    // písnička čekala na ťuknutí (iOS) – teď je gesto, tak ji pustíme
    if (this.songWaiting && this.songWanted && this.songEl) {
      this.songWaiting = false;
      void this.songEl.play().catch(() => (this.songWaiting = this.songWanted));
    }
  }

  private resume(): void {
    // iOS používá i nestandardní stav „interrupted“ – obnovujeme vše, co neběží.
    if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.18, slideTo?: number) {
    const ctx = this.ctx!;
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** Tón xylofonu: čistý sinus s krátkým „ťuk“ alikvotem, rychle doznívá. */
  note(freq: number, delay = 0): void {
    if (!this.enabled || !this.ctx) return;
    this.resume();
    // plnější tón – i z malého reproduktoru iPadu je dobře slyšet
    this.tone(freq, delay, 1.0, 'sine', 0.34);
    this.tone(freq, delay, 0.4, 'triangle', 0.08);
    this.tone(freq * 2, delay, 0.35, 'sine', 0.06);
    this.tone(freq * 4, delay, 0.1, 'sine', 0.04);
  }

  play(name: SfxName): void {
    if (!this.enabled || !this.ctx) return;
    this.resume();
    switch (name) {
      case 'place':
        this.tone(420, 0, 0.12, 'triangle', 0.3, 700);
        break;
      case 'remove':
        this.tone(600, 0, 0.14, 'triangle', 0.25, 300);
        break;
      case 'select':
      case 'click':
        this.tone(880, 0, 0.07, 'sine', 0.18);
        break;
      case 'soft':
        this.tone(330, 0, 0.18, 'sine', 0.18, 290);
        break;
      case 'collect':
        [784, 988, 1319].forEach((f, i) => this.tone(f, i * 0.07, 0.18, 'sine', 0.22));
        break;
      case 'animal':
        this.tone(500, 0, 0.18, 'sine', 0.22, 900);
        break;
      case 'jingle':
        // rolničky: hodně krátkých vysokých cinknutí
        for (let i = 0; i < 9; i++) this.tone(2400 + ((i * 557) % 1900), i * 0.035 + (i % 3) * 0.01, 0.12, 'triangle', 0.08);
        break;
      case 'ding':
        this.tone(1318.5, 0, 1.4, 'sine', 0.26);
        this.tone(2637, 0, 0.6, 'sine', 0.07);
        this.tone(3951, 0, 0.25, 'sine', 0.04);
        break;
      case 'bump':
        this.tone(180, 0, 0.25, 'sine', 0.3, 90);
        this.tone(320, 0.05, 0.2, 'triangle', 0.12, 200);
        break;
      case 'whoosh':
        this.tone(300, 0, 0.5, 'sine', 0.14, 1200);
        break;
      case 'puff':
        this.tone(220, 0, 0.16, 'triangle', 0.12, 160);
        break;
      case 'success':
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, i * 0.13, 0.25, 'triangle', 0.25));
        break;
    }
  }
}
