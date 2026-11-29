// Mängib spraidilehe animatsioone: nihutab elemendi CSS-tausta, et näidata õiget kaadrit.
class SpritePlayer {
	// Tagastab arvude massiivi [start, end), nt range(2, 5) -> [2, 3, 4]
	static range(start, end) {
		return Array.from({ length: end - start }, (_, i) => start + i);
	}

	// frameW / frameH / cols jäetakse tavaliselt null: need tuletatakse automaatselt
	// (elemendi CSS-mõõtmetest ja spraidilehe laiusest)
	constructor(el, { anims = {}, frameW = null, frameH = null, cols = null } = {}) {
		this.el = el;
		this.anims = anims;
		this.frameW = frameW;
		this.frameH = frameH;
		this.cols = cols;
		this._timer = null;     // praeguse animatsiooni setInterval
		this._resolve = null;   // praeguse play() lubaduse resolve-funktsioon

		// laheneb, kui leht (võetud elemendi CSS-taustast) on laaditud
		this.ready = new Promise((resolve, reject) => {
			const cs = getComputedStyle(el);
			// võtab url(...) seest failitee, jättes jutumärgid välja
			const match = /url\(["']?(.*?)["']?\)/.exec(cs.backgroundImage);
			if (!match) return reject(new Error("SpritePlayer: the element has no CSS background-image"));

			if (this.frameW === null) this.frameW = parseFloat(cs.width);
			if (this.frameH === null) this.frameH = parseFloat(cs.height);

			// Pilt laaditakse eraldi, et teada saada selle tegelikku laiust (ridade/veergude arvutamiseks)
			const img = new Image();
			img.onload = () => {
				if (this.cols === null) this.cols = Math.floor(img.naturalWidth / this.frameW);
				resolve();
			};
			img.onerror = () => reject(new Error(`SpritePlayer: could not load "${match[1]}"`));
			img.src = match[1];
		});
	}

	// Kaadri number -> (veerg, rida) ruudustikus; tausta nihutatakse vastupidises suunas, seega miinusmärk
	showFrame(index) {
		const col = index % this.cols;
		const row = Math.floor(index / this.cols);
		this.el.style.backgroundPosition = `${-col * this.frameW}px ${-row * this.frameH}px`;
	}

	// Katkestab käimasoleva animatsiooni (selle lubadus laheneb väärtusega false).
	stop() {
		clearInterval(this._timer);
		this._timer = null;
		if (this._resolve) {
			const resolve = this._resolve;
			this._resolve = null;
			resolve(false);
		}
	}

	// Mängib animatsiooni nimega `name`. Tagastab lubaduse: true = mängiti lõpuni,
	// false = katkestati. Lõpmatult korduv animatsioon ei lahene enne katkestamist.
	// onFrame(step, frameIndex) kutsutakse iga kaadri näitamisel.
	async play(name, { onFrame = null } = {}) {
		const anim = this.anims[name];
		if (!anim) throw new Error(`SpritePlayer: unknown animation "${name}"`);
		await this.ready;
		this.stop();

		const { frames, fps, loops = Infinity } = anim;

		return new Promise((resolve) => {
			this._resolve = resolve;
			let step = 0, played = 0;

			const show = () => {
				this.showFrame(frames[step]);
				if (onFrame) onFrame(step, frames[step]);
			};
			show();

			this._timer = setInterval(() => {
				step++;
				if (step >= frames.length) {
					played++;
					if (played >= loops) {
						// kõik kordused mängitud: lõpeta ja lahenda true-ga
						clearInterval(this._timer);
						this._timer = null;
						this._resolve = null;
						resolve(true);
						return;
					}
					step = 0;   // alusta uuesti algusest
				}
				show();
			}, 1000 / fps);
		});
	}
}
