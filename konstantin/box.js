(() => {
	const IDLE_DELAY_MS = 3000;  // aeg, mille möödudes karp hakkab "jõude" hüppama

	// frames = kaadrite numbrid spraidilehel, fps = kaadreid sekundis, loops = korduste arv (vaikimisi lõputult)
	const ANIMS = {
		jumping: { frames: SpritePlayer.range(0, 10),  fps: 8 },
		open:    { frames: SpritePlayer.range(10, 18), fps: 6, loops: 1 },
	};
	const IDLE_ANIM = "jumping";
	const ANIM = "open";
	const SWAP_AT_STEP = 4;   // "open" animatsiooni samm, millal karp vahetatakse kassi vastu (null = alles lõpus)

	const box = document.getElementById("box");
	const cat = document.getElementById("cat");
	const player = new SpritePlayer(box.querySelector(".box-sprite"), { anims: ANIMS });

	// Vahetus tehakse ainult üks kord, ka siis, kui onFrame ja then() mõlemad seda kutsuvad
	let swapped = false;
	function swap() {
		if (swapped) return;
		swapped = true;
		cat.hidden = false;                // CSS: kass hüppab karbi ees välja
		box.classList.add("fade-out");     // CSS: karp hajub selle taga
	}

	// jõudeolek: hakka pärast viivitust hüppama (klõps enne seda tühistab selle)
	const idleTimer = setTimeout(() => {
		player.play(IDLE_ANIM).catch((err) => console.warn(err));
	}, IDLE_DELAY_MS);

	box.addEventListener("click", () => {
		clearTimeout(idleTimer);
		// play() peatab enne jõudetsükli, nii et "open" võtab alati üle
		player.play(ANIM, {
			onFrame: (step) => {
				if (SWAP_AT_STEP !== null && step >= SWAP_AT_STEP) swap();
			},
		}).then(swap).catch((err) => {
			console.warn(err);    // nt spraidileht ei laadinud: kass antakse ikkagi kätte
			swap();
		});
	}, { once: true }); // ignoreeri edasisi klõpse, kuni animatsioon mängib
})();
