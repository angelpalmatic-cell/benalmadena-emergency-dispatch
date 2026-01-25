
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
            console.log('SirenPlayer: AudioContext created. State:', this.ctx.state);
        }
        return this.ctx;
    }

    async resume() {
        this.init();
        if (this.ctx && this.ctx.state === 'suspended') {
            await this.ctx.resume();
            console.log('SirenPlayer: Context resumed manually. State:', this.ctx.state);
        }
    }

    play(durationMs?: number) {
        console.log('SirenPlayer: Attempting to play siren...');

        // If already playing, just reset the timer if duration is provided
        if (this.isPlaying) {
            console.log('SirenPlayer: Already playing, resetting timer...');
            if (this.interval) clearTimeout(this.interval);
            if (durationMs) {
                this.interval = setTimeout(() => this.stop(), durationMs);
            }
            return;
        }

        this.init();
        if (!this.ctx) {
            console.error('SirenPlayer: AudioContext not initialized.');
            return;
        }

        const startSiren = () => {
            console.log('SirenPlayer: Starting oscillators...');
            this.isPlaying = true;

            const osc = this.ctx!.createOscillator();
            const gain = this.ctx!.createGain();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(440, this.ctx!.currentTime);
            gain.gain.setValueAtTime(0.2, this.ctx!.currentTime);

            osc.connect(gain);
            gain.connect(this.ctx!.destination);
            osc.start();

            const lfo = this.ctx!.createOscillator();
            lfo.type = 'square';
            lfo.frequency.value = 0.5;
            const lfoGain = this.ctx!.createGain();
            lfoGain.gain.value = 200;

            osc.frequency.value = 600;

            lfo.connect(lfoGain);
            lfoGain.connect(osc.frequency);
            lfo.start();

            this.osc1 = osc;
            (this as any)._lfo = lfo;
            (this as any)._gain = gain;

            if (this.interval) clearTimeout(this.interval);
            if (durationMs) {
                this.interval = setTimeout(() => this.stop(), durationMs);
            }
        };

        if (this.ctx.state === 'suspended') {
            console.log('SirenPlayer: Context is suspended, resuming...');
            this.ctx.resume().then(() => {
                console.log('SirenPlayer: Context resumed.');
                startSiren();
            }).catch(err => {
                console.error('SirenPlayer: Failed to resume context:', err);
            });
        } else {
            startSiren();
        }
    }

    stop() {
        console.log('SirenPlayer: Stopping siren...');
        if (!this.isPlaying) return;
        if (this.interval) clearTimeout(this.interval);
        if (this.osc1) {
            try {
                this.osc1.stop();
                if ((this as any)._lfo) (this as any)._lfo.stop();
                this.osc1.disconnect();
                if ((this as any)._lfo) (this as any)._lfo.disconnect();
                if ((this as any)._gain) (this as any)._gain.disconnect();
            } catch (e) {
                console.error('SirenPlayer: Error stopping oscillators:', e);
            }
        }
        this.isPlaying = false;
    }
}

export const siren = new SirenPlayer();
