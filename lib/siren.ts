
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

    play() {
        if (this.isPlaying) return;
        this.init();
        if (!this.ctx) return;

        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }

        this.isPlaying = true;

        // Create US High-Low siren style
        // Oscillator 1
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(600, this.ctx.currentTime);

        // Gain Env
        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();

        // Modulate LFO
        const lfo = this.ctx.createOscillator();
        lfo.type = 'square';
        lfo.frequency.value = 0.8; // Speed of High-Low

        // We want to jump between 600Hz and 1200Hz
        // But square LFO goes -1 to 1.
        // LFO Gain needs to be large enough to shift frequency.
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 300; // This will shift +/- 300

        // Base frequency is 900
        osc.frequency.value = 900;

        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start();

        this.osc1 = osc;

        // Store reference to stop later
        (this as any)._lfo = lfo;
        (this as any)._gain = gain;
    }

    stop() {
        if (!this.isPlaying) return;
        if (this.osc1) {
            try {
                this.osc1.stop();
                (this as any)._lfo.stop();
                this.osc1.disconnect();
                (this as any)._lfo.disconnect();
            } catch (e) { }
        }
        this.isPlaying = false;
    }
}

export const siren = new SirenPlayer();
