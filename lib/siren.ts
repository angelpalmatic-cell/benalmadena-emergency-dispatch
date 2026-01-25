
// Utility to produce a synthesized siren sound using Web Audio API so no assets are needed.
// This is more reliable than loading an mp3 which might fail or need bandwidth.

export class SirenPlayer {
    private ctx: AudioContext | null = null;
    private osc1: OscillatorNode | null = null;
    private constantNode: ConstantSourceNode | null = null;
    private isPlaying: boolean = false;
    private interval: any = null;

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
    }

    play(durationMs?: number) {
        if (this.isPlaying) return;
        this.init();
        if (!this.ctx) return;

        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }

        this.isPlaying = true;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(600, this.ctx.currentTime);
        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();

        const lfo = this.ctx.createOscillator();
        lfo.type = 'square';
        lfo.frequency.value = 0.8;
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 300;

        osc.frequency.value = 900;

        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start();

        this.osc1 = osc;
        (this as any)._lfo = lfo;
        (this as any)._gain = gain;

        if (durationMs) {
            this.interval = setTimeout(() => this.stop(), durationMs);
        }
    }

    stop() {
        if (!this.isPlaying) return;
        if (this.interval) clearTimeout(this.interval);
        if (this.osc1) {
            try {
                this.osc1.stop();
                (this as any)._lfo.stop();
                this.osc1.disconnect();
                (this as any)._lfo.disconnect();
                (this as any)._gain.disconnect();
            } catch (e) { }
        }
        this.isPlaying = false;
    }
}

export const siren = new SirenPlayer();
