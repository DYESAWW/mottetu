// Abifunktsioon: tagastab arvude massiivi nagu pythoni range()
const range = (start, end) => Array.from({ length: end - start }, (_, i) => start + i);

const FRAME_W = 32, FRAME_H = 32;   // ühe kaadri suurus spraidilehel (px)
const COLS = 11;                    // mitu kaadrit mahub spraidilehel ühte ritta

const MOVE_MS = 800;                // põgenemise kestus
const MIN_DIST = 150, MAX_DIST = 250;   // põgenemise kauguse vahemik (px)
const IDLE_DELAY_MS = 5000;         // kui kaua kass istub, enne kui algab jõudeanimatsioon

// Kassi kiikumine lohistamise ajal (vedru-simulatsioon, vt swingLoop)
const SWING_MAX_DEG = 8;            // maksimaalne kaldenurk
const SWING_GAIN = 0.008;           // kui tugevalt kursori kiirus kallet mõjutab
const SWING_SWAY_DEG = 2;           // pidev väike kõikumine, et kass ei oleks liiga jäik

const DROP_DIST = 50;               // kui palju kass maha kukub, kui lahti lasta (px)
const DROP_MS = 200;                // kukkumise kestus

const FLEE_SPREAD_DEG = 60;         // põgenemissuuna lubatud hälve "otse kursorist eemale" suunast (+/-)
// Kui kass on nurka surutud ja koonusesse ei mahu midagi, laiendatakse nurka +/- 90 kraadini
// (libiseb mööda seina, aga ei jookse kunagi kursori poole).
const FLEE_SPREAD_FALLBACK_DEG = 90;

// ---- vari ----
const SHADOW_GRAB_SCALE = 0.55;    // varju suurus, kui kassi hoitakse
const SHADOW_GRAB_OPACITY = 0.5;   // varju läbipaistmatus, kui kassi hoitakse
const LIFT_PX = 14;                // kui kõrgele kassi sprait varjust kõrgemale tõuseb, kui teda hoitakse
const GRAB_MS = 150;               // haaramisanimatsiooni kestus
const SHADOW_BOTTOM = "14%";       // vahemaa kassi alumisest servast (suurem = vari lähemal / kõrgemal)
const SHADOW_WIDTH = "55%";
const SHADOW_HEIGHT = "16%";
const SHADOW_PX_W = 14, SHADOW_PX_H = 5;   // piksligraafikast varju lahutusvõime
// [max normaliseeritud kaugus keskpunktist, alfa]: kontrollitakse järjekorras, seega servad saavad madalaima alfa
const SHADOW_LEVELS = [[0.55, 0.45], [0.8, 0.28], [1.0, 0.12]];

// ---- jalajäljed ----
const STEP_DIST = 22;              // kui palju (px) liigutakse kahe jälje vahel
const PAW_SIZE = 4;                // px, iga ruudukujulise jälje külje pikkus
const PAW_SIDE_OFFSET = 5;         // px, iga käpa kaugus liikumise keskjoonest
const PAW_COLOR = "#000000";
const PAW_OPACITY = 0.35;
const PAW_LIFETIME_MS = 4000;      // aeg, mille jooksul jälg täielikult kaob
const FEET_Y_FRAC = 0.35;          // jalgade asukoht kassi keskpunktist allpool, kassi kõrguse murdosana

// Animatsioonid: frames = kaadrite numbrid spraidilehel, fps = kaadreid sekundis,
// loops = mitu korda mängitakse (vaikimisi lõputult)
const ANIMS = {
	sitting:       { frames: range(352, 360), fps: 3 }, // mängitakse vaikimisi

	idleItchLeft:   { frames: range(429, 440), fps: 6, loops: 1 },
	idleItchRight:  { frames: range(441, 450), fps: 6, loops: 1 },
	idleWashSit:    { frames: range(396, 405), fps: 4, loops: 1 },
	idleMeowSit:    { frames: range(308, 311), fps: 3, loops: 1 },
	idleSleepRight: { frames: range(198, 200), fps: 1, loops: 4 },
	idleSleepLeft:  { frames: range(209, 211), fps: 1, loops: 4 },
	idleStandUp:    { frames: range(572, 576), fps: 2, loops: 1 },

	dragged:        { frames: [574],           fps: 8 },
	dropping:       { frames: [574, 573, 572], fps: 8, loops: 1 }, 

	walkRight:      { frames: range(66, 74),   fps: 8 },
	walkRightDown:  { frames: range(99, 105),  fps: 8 },
	walkDown:       { frames: range(44, 47),   fps: 8 },
	walkLeftDown:   { frames: range(88, 94),   fps: 8 },
	walkLeft:       { frames: range(77, 85),   fps: 8 },
	walkLeftUp:     { frames: range(121, 127), fps: 8 },
	walkUp:         { frames: range(55, 59),   fps: 8 },
	walkRightUp:    { frames: range(110, 116), fps: 8 },
};

const IDLE_ANIMS = ["idleItchLeft", "idleItchRight", "idleWashSit", "idleMeowSit", "idleSleepRight", "idleSleepLeft", "idleStandUp"]; // jõudeanimatsioonide hulk, millest valitakse juhuslikult

// ---- heliefektid ----
// Võti on animatsiooni nimi: sama nimega animatsiooni käivitamisel mängitakse heli automaatselt (vt play)
const SOUNDS = {
	idleMeowSit: "../assets/meow.mp3",
	awp:  "../assets/awp.mp3",     // näide: lisa siia rohkem helisid
};
const SOUND_VOLUME = 0.1;          // vahemikus 0 kuni 1

const sounds = {};
for (const [name, src] of Object.entries(SOUNDS)) {
	const audio = new Audio(src);
	audio.preload = "auto";
	audio.volume = SOUND_VOLUME;
	sounds[name] = audio;
}

// tagastab true, kui heli algas, ja false, kui ei saanud (tundmatu nimi või brauser blokeeris)
function playSound(name) {
	const audio = sounds[name];
	if (!audio) return Promise.resolve(false);
	audio.currentTime = 0;
	return audio.play().then(
		() => true,
		(err) => { console.warn("cat sound:", err.message); return false; }
	);
}

// mängib heli `delayMs` millisekundit pärast lehe laadimise lõppu
function playSoundAfterLoad(name, delayMs = 0) {
	if (!sounds[name]) return;

	const run = () => setTimeout(async () => {
		if (await playSound(name)) return;
		// Brauserid blokeerivad automaatse heli, kuni kasutaja lehega suhtleb:
		// proovime uuesti esimesel klõpsul või klahvivajutusel
		const retry = () => playSound(name);
		addEventListener("pointerdown", retry, { once: true });
		addEventListener("keydown", retry, { once: true });
	}, delayMs);

	if (document.readyState === "complete") run();
	else addEventListener("load", run, { once: true });
}

playSoundAfterLoad("awp", 1650);

// ära muuda järjekorda, muidu lähevad trigonomeetrilised arvutused katki
// (indeks = 45-kraadine sektor alates "paremale", liikudes päripäeva, kuna ekraani y-telg on suunatud alla)
const DIRECTIONS = [
	"walkRight",
	"walkRightDown",
	"walkDown",
	"walkLeftDown",
	"walkLeft",
	"walkLeftUp",
	"walkUp",
	"walkRightUp",
];

const cat = document.getElementById("cat");
const sprite = cat.querySelector(".sprite");

cat.style.touchAction = "none";   // puuteekraanil lohistab kassi, selle asemel et lehte kerida
cat.style.userSelect = "none";
cat.style.cursor = "grab";

// ---- vari ----
// Sprait peab olema positsioneeritud ja z-index 1, et ta jääks varju (z-index 0) peale
if (getComputedStyle(sprite).position === "static") sprite.style.position = "relative";
sprite.style.zIndex = "1";

// Joonistab canvasele väikese pikslivarju (ellips, mille servad on läbipaistvamad)
// ja tagastab selle data-URL-ina
function makePixelShadowURL() {
	const c = document.createElement("canvas");
	c.width = SHADOW_PX_W;
	c.height = SHADOW_PX_H;
	const g = c.getContext("2d");
	for (let py = 0; py < SHADOW_PX_H; py++) {
		for (let px = 0; px < SHADOW_PX_W; px++) {
			// piksli keskpunkti normaliseeritud kaugus ellipsi keskpunktist (1 = ellipsi serv)
			const dx = (px + 0.5 - SHADOW_PX_W / 2) / (SHADOW_PX_W / 2);
			const dy = (py + 0.5 - SHADOW_PX_H / 2) / (SHADOW_PX_H / 2);
			const d = Math.hypot(dx, dy);
			let a = 0;
			for (const [maxD, alpha] of SHADOW_LEVELS) {
				if (d <= maxD) { a = alpha; break; }
			}
			if (a > 0) {
				g.fillStyle = `rgba(0,0,0,${a})`;
				g.fillRect(px, py, 1, 1);
			}
		}
	}
	return c.toDataURL();
}

const SHADOW_IMAGE = `url(${makePixelShadowURL()})`;
// CSS-muutuja, et karbi vari (style.css, #box-shadow) kasutaks sama pilti
document.documentElement.style.setProperty("--pixel-shadow", SHADOW_IMAGE);

const shadow = document.createElement("div");
Object.assign(shadow.style, {
	position: "absolute",
	left: "50%",
	bottom: SHADOW_BOTTOM,
	width: SHADOW_WIDTH,
	height: SHADOW_HEIGHT,
	translate: "-50% 0",
	backgroundImage: SHADOW_IMAGE,
	backgroundSize: "100% 100%",
	imageRendering: "pixelated",
	pointerEvents: "none",
	zIndex: "0",
	scale: "1",
	opacity: "1",
});
cat.prepend(shadow);

// Tõstab kassi üles (vari kahaneb ja muutub heledamaks) või toob tagasi maha
function setLifted(lifted, ms, easing) {
	const t = `${ms}ms ${easing}`;
	shadow.style.transition = `scale ${t}, opacity ${t}`;
	sprite.style.transition = `translate ${t}`;
	shadow.style.scale = lifted ? String(SHADOW_GRAB_SCALE) : "1";
	shadow.style.opacity = lifted ? String(SHADOW_GRAB_OPACITY) : "1";
	sprite.style.translate = lifted ? `0 -${LIFT_PX}px` : "0 0";
}

// ---- jalajäljed ----
const stepLayer = document.createElement("div");
Object.assign(stepLayer.style, {
	position: "fixed",
	inset: "0",
	pointerEvents: "none",
	overflow: "hidden",
	zIndex: "0",
});
document.body.appendChild(stepLayer);
// hoia kass jälgede kohal
if (getComputedStyle(cat).zIndex === "auto") cat.style.zIndex = "1";

function placePaw(x, y, heading, side) {
	// side = +1 / -1: käpp nihutatakse liikumissuunaga risti (vasak või parem pool)
	const px = x + Math.cos(heading + Math.PI / 2) * PAW_SIDE_OFFSET * side;
	const py = y + Math.sin(heading + Math.PI / 2) * PAW_SIDE_OFFSET * side;

	const paw = document.createElement("div");
	Object.assign(paw.style, {
		position: "absolute",
		left: px - PAW_SIZE / 2 + "px",
		top: py - PAW_SIZE / 2 + "px",
		width: PAW_SIZE + "px",
		height: PAW_SIZE + "px",
		backgroundColor: PAW_COLOR,
		opacity: String(PAW_OPACITY),
		transition: `opacity ${PAW_LIFETIME_MS}ms ease-in`,
	});
	stepLayer.appendChild(paw);

	// alusta tuhmumist järgmisel kaadril (kaks korda rAF, et brauser jõuaks algse opacity'ga renderdada
	// ja üleminek tõesti käivituks), seejärel eemalda element
	requestAnimationFrame(() => requestAnimationFrame(() => { paw.style.opacity = "0"; }));
	setTimeout(() => paw.remove(), PAW_LIFETIME_MS + 100);
}

// Kassi jalgade asukoht ekraanil (veidi keskpunktist allpool)
function feetPoint() {
	const r = cat.getBoundingClientRect();
	return { x: r.left + r.width / 2, y: r.top + r.height / 2 + r.height * FEET_Y_FRAC };
}

// Iga uus jalajälgede tsükkel saab oma numbri; vana tsükkel näeb, et number on muutunud, ja lõpetab.
// See on vajalik, kuna `moving` võib samas tikis false -> true minna ja vana tsükkel jätkaks muidu.
let stepToken = 0;

function startFootsteps(heading) {
	const myToken = ++stepToken;
	let last = feetPoint();
	let dist = 0;      // viimasest jäljest läbitud vahemaa
	let side = 1;

	placePaw(last.x, last.y, heading, side);
	side = -side;

	function tick() {
		if (!moving || myToken !== stepToken) return;   // peatub kohale jõudes, kinnihaaramisel või kui asendati uuega
		const p = feetPoint();
		dist += Math.hypot(p.x - last.x, p.y - last.y);
		last = p;
		// while (mitte if), sest kiirel kaadril võib läbitud vahemaa ületada mitu sammu korraga
		while (dist >= STEP_DIST) {
			dist -= STEP_DIST;
			placePaw(p.x, p.y, heading, side);
			side = -side;                      // vasak käpp, parem käpp, vasak käpp ...
		}
		requestAnimationFrame(tick);
	}
	requestAnimationFrame(tick);
}

// Näitab spraidilehelt kaadrit numbriga `index` (nihutades tausta ruudustikus õigesse kohta)
function showFrame(index) {
	const col = index % COLS;
	const row = Math.floor(index / COLS);
	sprite.style.backgroundPosition = `${-col * FRAME_W}px ${-row * FRAME_H}px`;
}

let timer, current;
function play(name) {
	if (current === name) return;   // sama animatsioon juba käib, ei alusta otsast
	current = name;
	clearInterval(timer);
	const { frames, fps, loops = Infinity } = ANIMS[name];
	let i = 0, played = 0;
	showFrame(frames[0]);
	playSound(name);
	timer = setInterval(() => {
		i++;
		if (i >= frames.length) {
			played++;
			if (played >= loops) {
				clearInterval(timer);
				onAnimationEnd(name);
				return;
			}
			i = 0;
		}
		showFrame(frames[i]);
	}, 1000 / fps);
}

// ---- istumine / jõudeloogika ----
let idleTimer, lastIdle;

function goSitting() {
	play("sitting");
	scheduleIdle();
}

function scheduleIdle() {
	clearTimeout(idleTimer);
	if (IDLE_ANIMS.length === 0) return;
	idleTimer = setTimeout(() => {
		if (cat.hidden) { scheduleIdle(); return; }   // alles karbis: proovi hiljem uuesti
		if (moving || dragging) return;
		// vali juhuslik jõudeanimatsioon, vältides võimalusel kohest kordust
		const pool = IDLE_ANIMS.length > 1
			? IDLE_ANIMS.filter(n => n !== lastIdle)
			: IDLE_ANIMS;
		lastIdle = pool[Math.floor(Math.random() * pool.length)];
		play(lastIdle);
	}, IDLE_DELAY_MS);
}

// Kutsutakse, kui lõplik (loops != Infinity) animatsioon on lõppenud
function onAnimationEnd(name) {
	if (IDLE_ANIMS.includes(name) || name === "dropping") goSitting();
}

// ---- liikumine ----
// Valib liikumissuunale vastava kõnnianimatsiooni.
// atan2 annab nurga radiaanides; jagame 45° (PI/4) sektoriteks ja ümardame lähima sektorini.
// "+ 8" ja "% 8" teevad negatiivsed sektorid (nt -1) indeksiteks vahemikus 0..7.
function directionFor(dx, dy) {
	const angle = Math.atan2(dy, dx);
	const sector = Math.round(angle / (Math.PI / 4));
	return DIRECTIONS[(sector + 8) % 8];
}

// Valib põgenemise sihtpunkti vastavalt sellele, kust kursor kassile lähenes.
function pickTarget(cursorX, cursorY) {
	const x = cat.offsetLeft, y = cat.offsetTop;
	const maxX = innerWidth  - cat.offsetWidth;
	const maxY = innerHeight - cat.offsetHeight;

	// suund kursorist läbi kassi keskpunkti = "otse eemale"
	const r = cat.getBoundingClientRect();
	const awayAngle = Math.atan2(
		(r.top  + r.height / 2) - cursorY,
		(r.left + r.width  / 2) - cursorX
	);

	let nx = x, ny = y;
	let found = false;
	// Esmalt proovime kitsast koonust, kui ükski katse ekraanile ei mahu, siis laiemat
	for (const spreadDeg of [FLEE_SPREAD_DEG, FLEE_SPREAD_FALLBACK_DEG]) {
		const spread = spreadDeg * Math.PI / 180;
		for (let tries = 0; tries < 10 && !found; tries++) {
			const a = awayAngle + (Math.random() * 2 - 1) * spread;   // juhuslik nurk vahemikus +/- spread
			const dist = MIN_DIST + Math.random() * (MAX_DIST - MIN_DIST);
			nx = x + Math.cos(a) * dist;
			ny = y + Math.sin(a) * dist;
			if (nx >= 0 && nx <= maxX && ny >= 0 && ny <= maxY) found = true;   // mahub ekraanile
		}
		if (found) break;
	}
	// varuvariant: kui ükski juhuslik katse ei mahtunud, piira ekraani servadega
	nx = Math.max(0, Math.min(maxX, nx));
	ny = Math.max(0, Math.min(maxY, ny));
	return { x, y, nx, ny };
}

let moving = false, dragging = false, moveTimer;

// kursori viimane teadaolev asukoht (mouseenter ei käivitu uuesti, kui kursor kassi peal püsib)
let mouseX = null, mouseY = null;
document.addEventListener("pointermove", (e) => { mouseX = e.clientX; mouseY = e.clientY; });

function cursorOverCat() {
	if (mouseX === null) return false;
	const r = cat.getBoundingClientRect();
	return mouseX >= r.left && mouseX <= r.right && mouseY >= r.top && mouseY <= r.bottom;
}

cat.addEventListener("mouseenter", (e) => {
	mouseX = e.clientX; mouseY = e.clientY;
	flee(e.clientX, e.clientY);
});

// true, kui CSS-i jump-out animatsioon (kass hüppab karbist välja) parajasti käib
function jumpingOut() {
	return cat.getAnimations().some(a => a.animationName === "jump-out");
}

// kursor on kassi ilmumisel tavaliselt veel kassi peal (sa just klõpsasid seal karbil)
cat.addEventListener("animationend", (e) => {
	if (e.animationName === "jump-out" && cursorOverCat()) flee(mouseX, mouseY);
});

// Kass jookseb kursori eest ära: valib sihtpunkti, käivitab kõnnianimatsiooni,
// liigutab kassi CSS-i üleminekuga ja jätab jalajäljed.
function flee(cursorX, cursorY) {
	if (moving || dragging || jumpingOut()) return;

	const { x, y, nx, ny } = pickTarget(cursorX, cursorY);
	if (Math.hypot(nx - x, ny - y) < 1) return;   // pole kuhugi minna

	moving = true;
	clearTimeout(idleTimer);  // tühista ootel jõudeanimatsioon
	play(directionFor(nx - x, ny - y));

	cat.style.transition = `left ${MOVE_MS}ms linear, top ${MOVE_MS}ms linear`;
	cat.style.left = nx + "px";
	cat.style.top  = ny + "px";

	startFootsteps(Math.atan2(ny - y, nx - x));

	moveTimer = setTimeout(() => {
		moving = false;
		goSitting();
		// kursor võib veel kassi peal olla (nt järgnes või jäi siia seisma): jookse uuesti
		if (cursorOverCat()) flee(mouseX, mouseY);
	}, MOVE_MS);
}

// ---- kiikumine ----
// Kass pöörleb enda keskpunkti ümber
cat.style.transformOrigin = "50% 50%";

let angle = 0, angVel = 0, cursorVx = 0, swingRaf = null, lastT = 0;

// Vedrumudel: nurk püüab sihtnurga poole (K), samal ajal summutab liikumist (C).
// Lohistamise ajal sõltub siht kursori horisontaalkiirusest, nii kaldub kass liikumise vastassuunas.
function swingLoop(t) {
	const dt = Math.min((t - lastT) / 1000, 0.05);   // sekundites, piiratud, et vahelejäänud kaadrid simulatsiooni ei lõhuks
	lastT = t;

	const K = 70;                       // vedru jäikus
	const C = dragging ? 5 : 9;         // summutus (vabastamise järel tugevam, et kass rahuneks)

	let target = 0;
	if (dragging) {
		target = -cursorVx * SWING_GAIN + Math.sin(t / 1000 * 5) * SWING_SWAY_DEG;
		target = Math.max(-SWING_MAX_DEG, Math.min(SWING_MAX_DEG, target));
		cursorVx *= 0.9;                // kursori kiirus hääbub, kui hiir seisma jääb
	}

	angVel += (K * (target - angle) - C * angVel) * dt;
	angle += angVel * dt;

	cat.style.transform = `rotate(${angle}deg)`;

	// jätka, kuni kass on rahunenud (nurk ja kiirus peaaegu nullis)
	if (dragging || Math.abs(angle) > 0.05 || Math.abs(angVel) > 0.05) {
		swingRaf = requestAnimationFrame(swingLoop);
	} else {
		angle = angVel = 0;
		cat.style.transform = "";
		swingRaf = null;
	}
}

function startSwing() {
	if (swingRaf) return;   // tsükkel juba käib
	lastT = performance.now();
	swingRaf = requestAnimationFrame(swingLoop);
}

// ---- lohistamine ----
let lastPX = 0, lastPT = 0;

function moveCatToCursor(e) {
	// kassi keskpunkt järgib kursorit, piiratud lehe servadega
	const maxX = innerWidth  - cat.offsetWidth;
	const maxY = innerHeight - cat.offsetHeight;
	cat.style.left = Math.max(0, Math.min(maxX, e.clientX - cat.offsetWidth  / 2)) + "px";
	cat.style.top  = Math.max(0, Math.min(maxY, e.clientY - cat.offsetHeight / 2)) + "px";
}

cat.addEventListener("pointerdown", (e) => {
	if (e.button !== 0) return;   // ainult vasak hiireklahv
	e.preventDefault();

	// peata käimasolev põgenemine või kukkumine ja külmuta kass praegusesse kohta
	clearTimeout(moveTimer);
	clearTimeout(idleTimer);
	moving = false;                                // peatab ka jalajälgede tsükli
	const cs = getComputedStyle(cat);
	const curLeft = cs.left, curTop = cs.top;      // praegune (animeeritud) asukoht
	// Ilma selleta jätkaks CSS-i üleminek sihtpunkti poole; arvutatud väärtuse
	// kirjutamine ja ülemineku keelamine kinnitab kassi praegusesse kohta.
	cat.style.transition = "none";
	cat.style.left = curLeft;
	cat.style.top  = curTop;

	dragging = true;
	cat.setPointerCapture(e.pointerId);            // pointermove tuleb ka siis, kui kursor kassist välja läheb
	cat.style.cursor = "grabbing";
	play("dragged");
	setLifted(true, GRAB_MS, "ease-out");          // kass tõuseb, vari kahaneb

	lastPX = e.clientX; lastPT = e.timeStamp;
	cursorVx = 0;
	angVel += 40;                                  // väike tõuge, et kiikumine algaks
	moveCatToCursor(e);
	startSwing();
});

cat.addEventListener("pointermove", (e) => {
	if (!dragging) return;
	moveCatToCursor(e);

	const dt = e.timeStamp - lastPT;
	if (dt > 0) {
		const vx = (e.clientX - lastPX) / dt * 1000;     // px/s
		cursorVx = cursorVx * 0.7 + vx * 0.3;            // silutud (eksponentsiaalne keskmistamine)
	}
	lastPX = e.clientX; lastPT = e.timeStamp;
});

function endDrag() {
	if (!dragging) return;
	dragging = false;                              // kiikumine jätkub ja summutub ise
	cat.style.cursor = "grab";
	play("dropping");                              // mängib ühe korra, siis goSitting()

	// kuku DROP_DIST px, peatudes lehe alumises servas
	const maxY = innerHeight - cat.offsetHeight;
	const targetY = Math.min(maxY, cat.offsetTop + DROP_DIST);
	cat.style.transition = `top ${DROP_MS}ms ease-in`;   // ease-in tundub nagu raskusjõud
	cat.style.top = targetY + "px";

	// vari kasvab tagasi sama ajaga, mis kass langeb, sama kiirendusega
	setLifted(false, DROP_MS, "ease-in");
}
cat.addEventListener("pointerup", endDrag);
cat.addEventListener("pointercancel", endDrag);

goSitting();
