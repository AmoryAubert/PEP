const API = "https://api.miracleparade.com/v1";
const state = {
	tab: "creatures",
	data: { creatures: [], flowers: [], crops: [], recipes: [] },
	recipeDetails: {},
	flowerPairs: [],
	flowerColours: [],
	entities: {},
	iconCatalog: [],
	busy: false,
};
const $ = (s) => document.querySelector(s);
const lang = (x) =>
	(typeof x === "string" ? x : x?.fra || x?.eng || x?.deu || "").replace(
		/Dough/gi,
		"Sous",
	);
const esc = (s) =>
	String(s ?? "").replace(
		/[&<>"']/g,
		(c) =>
			({
				"&": "&amp;",
				"<": "&lt;",
				">": "&gt;",
				'"': "&quot;",
				"'": "&#39;",
			})[c],
	);
const val = (x) => {
	if (x == null) return "";
	if (typeof x === "string") return x.replace(/Dough/gi, "Sous");
	if (typeof x === "number") return String(x);
	if (Array.isArray(x))
		return [...new Set(x.map(val).filter(Boolean))].join(", ");
	if (typeof x === "object") {
		for (const k of [
			"value",
			"fra",
			"name",
			"label",
			"planet",
			"planetoid",
			"location",
			"area",
			"habitat",
			"region",
			"amount",
			"title",
		])
			if (x[k] != null) {
				const v = val(x[k]);
				if (v) return v;
			}
		return "";
	}
	return String(x);
};
function rankLabel(v) {
	const s = String(val(v) || "")
		.trim()
		.toLowerCase();
	if (!s) return "Commun";
	if (["bas", "normal", "commun", "common", "ordinaire"].includes(s))
		return "Commun";
	if (["rare", "épique", "epique", "epic"].includes(s)) return "Épique";
	if (
		[
			"supérieur",
			"superieur",
			"légendaire",
			"legendaire",
			"legendary",
		].includes(s)
	)
		return "Légendaire";
	return val(v);
}
function rarityLabel(v) {
	const s = String(val(v) || "")
		.trim()
		.toLowerCase();
	if (!s || s === "0" || s === "1") return "Commun";
	if (s === "2") return "Épique";
	if (s === "3") return "Légendaire";
	return rankLabel(s);
}
function spawnValues(v, out = []) {
	if (v == null) return out;

	if (Array.isArray(v)) {
		// Reconnaître les horaires avant de parcourir les éléments.
		if (v.length === 2) {
			const pair = v.map(Number).join(", ");
			if (pair === "18, 6" || pair === "6, 18") {
				if (!out.includes(pair)) out.push(pair);
				return out;
			}
		}

		v.forEach((x) => spawnValues(x, out));
		return out;
	}

	if (typeof v === "string" || typeof v === "number") {
		const s = String(v).trim();
		if (s && !out.includes(s)) out.push(s);
		return out;
	}

	if (typeof v === "object") {
		Object.values(v).forEach((x) => spawnValues(x, out));
	}

	return out;
}
const spawnAliases = [
	[/^planetoid\.starsea$/i, "Mer stellaire"],
	[/^planetoid\.hexia$/i, "Hexia"],
	[/^planetoid\.tafa$/i, "Taffeh"],
	[/^18\s*,\s*6$/, "Nuit"],
	[/^6\s*,\s*18$/, "Jour"],
	[/^rain$/i, "Pluie"],
	[/^snow$/i, "Neige"],
	[/^spring$/i, "Printemps"],
	[/^summer$/i, "Été"],
	[/^autumn$/i, "Automne"],
	[/^fall$/i, "Automne"],
	[/^winter$/i, "Hiver"],
];
function spawnLabel(v) {
	const s = String(v ?? "").trim();
	if (/^planetoid$/i.test(s) || !s) return "";
	for (const [re, label] of spawnAliases) if (re.test(s)) return label;
	return s
		.replace(/^planetoid\./i, "")
		.replace(/[._]/g, " ")
		.replace(/\b\w/g, (c) => c.toUpperCase());
}
function spawnIcon(label) {
	return { Nuit: "🌙", Jour: "☀️", Pluie: "🌧️", Neige: "❄️" }[label] || "";
}
function spawnHtml(v) {
	const vals = spawnValues(v);
	const labels = [...new Set(vals.map(spawnLabel).filter(Boolean))];
	return labels
		.map((label) => {
			const icon = spawnIcon(label);
			return `<span class="spawn-tag">${icon ? `<span aria-hidden="true">${icon}</span>` : ""}${esc(label)}</span>`;
		})
		.join(" ");
}
function spawnText(v) {
	return [...new Set(spawnValues(v).map(spawnLabel).filter(Boolean))].join(
		" · ",
	);
}
const extra = (x, label) => {
	const e = (x?.extra || []).find((a) => lang(a?.label) === label);
	return val(e?.value);
};
const money = (x) => val(x).replace(/Dough/gi, "Sous");
const nm = (x) => lang(x?.name) || x?.slug || x?.id || "Sans nom";
const img = (x) => x?.icon || x?.image || x?.imageUrl || "";
const objRef = (x) => (Array.isArray(x) ? x[0] : x);
const refName = (ref) => {
	const x = state.entities[ref];
	return x ? nm(x) : "";
};
const refIcon = (ref) => state.entities[ref]?.icon || "";
function qualityClass(q) {
	q = String(q || "").toLowerCase();
	if (/spécial|special/.test(q)) return "special";
	if (/épique|epic|rare|strange|plump|étrange|dodue/.test(q)) return "epic";
	if (/légendaire|legendary|dreamcrown|crown|parangon/.test(q))
		return "legendary";
	return "";
}
function creatureRows() {
	return state.data.creatures.map((x) => ({
		x,
		name: nm(x),
		category: val(x.category),
		rarity: rarityLabel(x.rarity),
		price: money(x.sellPrice),
		planet: spawnText(x.spawn),
		habitat: val(x.habitat),
		class: val(x.creatureClass),
	}));
}
function cropRows() {
	return state.data.crops
		.map((x) => {
			const species =
				extra(x, "Culture") ||
				nm(x).replace(/\s+(rabougrie|étrange|dodue|parangon.*)$/i, "");
			const q = extra(x, "Qualité");
			let cls = qualityClass(q);
			if (/rabougri|stunted|ordinaire|normal/i.test(q)) cls = "";
			return {
				x,
				name: nm(x),
				species,
				q,
				cls,
				rank: rankLabel(extra(x, "Rang")),
				price: money(extra(x, "Fourchette de prix à la Bourse verte")),
				how: extra(x, "Comment le cultiver"),
			};
		})
		.sort(
			(a, b) =>
				a.species.localeCompare(b.species, "fr") ||
				rankQ(a.q) - rankQ(b.q) ||
				a.name.localeCompare(b.name, "fr"),
		);
}
function rankQ(q) {
	const s = String(q).toLowerCase();
	if (/rabougri|stunted/.test(s)) return 0;
	if (/ordinaire|normal/.test(s)) return 1;
	if (/étrange|strange/.test(s)) return 2;
	if (/dodue|plump/.test(s)) return 3;
	if (/dreamcrown|parangon/.test(s)) return 4;
	if (/crown/.test(s)) return 5;
	return 6;
}
function flowerTierLabel(v) {
	const s = String(val(v) || "")
		.trim()
		.toLowerCase();

	if (/^excel{1,2}ent(e)?$/.test(s)) return "Rare";

	return rankLabel(v);
}
function flowerRows() {
	return state.flowerColours
		.map((r) => {
			const c = objRef(r.colour);
			return {
				species: lang(r.species),
				name: lang(c?.name),
				ref: c?.ref,
				tier: flowerTierLabel(r.tier),
				obtained: lang(r.obtained),
			};
		})
		.sort(
			(a, b) =>
				a.species.localeCompare(b.species, "fr") ||
				a.name.localeCompare(b.name, "fr"),
		);
}
function normalizeIngredientName(value) {
	return String(value || "")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.trim();
}

function ingredientImages(name) {
	const normalize = normalizeIngredientName;

	const aliases = {
		"fruit / fleur": ["mangue", "marguerite violette"],
		fruit: ["mangue"],
		"fruits de mer": ["atergatis integerrimus"],
		"fruit de mer": ["atergatis integerrimus"],
		"poisson d'eau salée": ["poisson-clown"],
		céréales: ["blé"],
		légumes: ["chou"],
		"fruit vert": ["melon"],
		"fruit rouge": ["pomme"],
		"fruit jaune": ["mangue"],
		"légume vert": ["concombre"],
		"légume rouge": ["tomate"],
		"légume jaune": ["carotte"],
		"pousse de bamboo": ["pousse de bambou"],
		"bamboo shoot": ["pousse de bambou"],
		champignon: ["champignon"],
		mangue: ["mangue"],
		"fruit de cactus": ["fruit de cactus"],

		// Correspondances déjà présentes
		fleur: ["marguerite violette"],
		melon: ["melon"],
		poisson: ["pomfret argenté"],
		langouste: ["homard neptune"],
		tomate: ["tomate"],
		"poisson d'eau douce": ["piranha"],
		mollusque: ["pétoncle manteau"],
		crevette: ["crevette tigrée"],
		oursin: ["oursin"],
		crabe: ["atergatis integerrimus"],
	};

	const targets = aliases[normalize(name)] || [name];

	const sources = [
		...(state.data.crops || []),
		...(state.data.creatures || []),
		...(state.iconCatalog || []),
	];

	return targets
		.map((target) => {
			const wanted = normalize(target);

			const match = sources.find((item) => {
				const itemName = item.name?.fra || item.name || item.full || "";
				return normalize(itemName) === wanted;
			});

			return match?.icon || match?.url || "";
		})
		.filter(Boolean);
}

function ingredientImage(name) {
	return ingredientImages(name)[0] || "";
}
function recipeRows() {
	const ds = state.data.recipes;
	return ds
		.map((r) => {
			const dish = objRef(r.dish),
				id = dish?.ref || r.id,
				detail = state.recipeDetails[id] || {};
			return {
				id,
				name: lang(dish?.name) || nm(detail),
				icon: dish?.icon || detail.icon || r.icon,
				category: lang(r.category),
				cookware: lang(r.cookware)
					.replace(/\s*[·•-].*$/, "")
					.trim(),
				price: `${money(r.priceLow)} – ${money(r.priceHigh)}`,
				raw: detail,
			};
		})
		.filter((r) => r.name);
}
function populateFilter(items, field) {
	const vals = [...new Set(items.map((x) => x[field]).filter(Boolean))].sort(
		(a, b) => String(a).localeCompare(String(b), "fr"),
	);
	$("#filter").innerHTML =
		'<option value="">Tous les filtres</option>' +
		vals
			.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`)
			.join("");
}
function itemCell(image, name, sub = "") {
	return `<div class="item">${image ? `<img loading="lazy" src="${esc(image)}" alt="" onerror="this.style.visibility='hidden'">` : '<span class="mini" style="display:grid;place-items:center">✦</span>'}<div><div class="name">${esc(name)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ""}</div></div>`;
}
function table(headers, body) {
	return `<div class="table-wrap"><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${body || '<tr><td class="empty" colspan="8">Aucun résultat.</td></tr>'}</tbody></table></div>`;
}
function render() {
	const q = $("#search").value.toLocaleLowerCase("fr").trim(),
		f = $("#filter").value;
	let rows = "",
		count = 0;
	if (state.tab === "creatures") {
		let a = creatureRows().filter(
			(r) =>
				(!q || JSON.stringify(r).toLowerCase().includes(q)) &&
				(!f || r.category === f),
		);
		count = a.length;
		rows = a
			.map(
				(r) =>
					`<tr><td>${itemCell(img(r.x), r.name, r.x.name?.eng || "")}</td><td>${esc(r.category)}</td><td>${esc(r.rarity)}</td><td>${esc(r.price)}</td><td><div class="spawn-list">${spawnHtml(r.x.spawn)}</div></td><td>${esc(r.habitat)}</td></tr>`,
			)
			.join("");
		$("#tableHost").innerHTML = table(
			[
				"Créature",
				"Type",
				"Rareté",
				"Prix de vente",
				"Planète / lieu",
				"Habitat",
			],
			rows,
		);
	}
	if (state.tab === "crops") {
		let a = cropRows().filter(
			(r) =>
				(!q || JSON.stringify(r).toLowerCase().includes(q)) &&
				(!f || r.species === f),
		);
		count = a.length;
		let prev = "";
		rows = a
			.map((r) => {
				let g = "";
				if (r.species !== prev) {
					g = `<tr class="group-row"><td colspan="4">🌿 ${esc(r.species)}</td></tr>`;
					prev = r.species;
				}
				return (
					g +
					`<tr><td>${itemCell(img(r.x), r.name)}</td><td>${r.cls ? `<span class="quality ${r.cls}">${esc(r.q)}</span>` : esc(r.q)}</td><td>${esc(r.rank)}</td><td>${esc(r.price)}</td></tr>`
				);
			})
			.join("");
		$("#tableHost").innerHTML = table(
			["Culture / variété", "Qualité", "Rang", "Prix de vente"],
			rows,
		);
	}
	if (state.tab === "flowers") {
		let a = flowerRows().filter(
			(r) =>
				(!q || JSON.stringify(r).toLowerCase().includes(q)) &&
				(!f || r.species === f),
		);
		count = a.length;
		let prev = "";
		rows = a
			.map((r) => {
				let g = "";
				if (r.species !== prev) {
					g = `<tr class="group-row"><td colspan="3">🌷 ${esc(r.species)}</td></tr>`;
					prev = r.species;
				}
				const im = refIcon(r.ref);
				return (
					g +
					`<tr><td>${itemCell(im, r.name, r.tier)}</td><td>${esc(r.tier)}</td><td>${esc(r.obtained)}</td></tr>`
				);
			})
			.join("");
		const crosses = state.flowerPairs.filter((p) => {
			const sp = lang(p.species),
				a1 = lang(objRef(p.parentA)?.name),
				b1 = lang(objRef(p.parentB)?.name),
				out = lang(objRef(p.result)?.name);
			return (
				(!f || sp === f) &&
				(!q || `${sp} ${a1} ${b1} ${out}`.toLowerCase().includes(q))
			);
		});
		let crossRows = "",
			last = "";
		for (const p of crosses) {
			const sp = lang(p.species);
			if (sp !== last) {
				crossRows += `<tr class="group-row"><td colspan="2">🧬 ${esc(sp)}</td></tr>`;
				last = sp;
			}
			const a1 = objRef(p.parentA),
				b1 = objRef(p.parentB),
				out = objRef(p.result);
			const node = (o) =>
				`<span class="flower-node">${refIcon(o?.ref) ? `<img loading="lazy" src="${esc(refIcon(o.ref))}" alt="">` : ""}${esc(lang(o?.name) || "Inconnu")}</span>`;
			crossRows += `<tr><td><div class="cross">${node(a1)} <b>+</b> ${node(b1)}</div></td><td><div class="cross"><span class="arrow">→</span>${node(out)}</div></td></tr>`;
		}
		$("#tableHost").innerHTML =
			table(["Variété", "Rang", "Obtention"], rows) +
			`<h3 style="margin:22px 2px 10px">🧬 Croisements connus (${crosses.length})</h3>` +
			table(["Parents", "Résultat"], crossRows);
	}
	if (state.tab === "recipes") {
		let a = recipeRows().filter(
			(r) =>
				(!q || JSON.stringify(r).toLowerCase().includes(q)) &&
				(!f || r.category === f),
		);
		count = a.length;
		rows = a
			.map((r) => {
				const raw = r.raw;
				const ing = extra(raw, "Ingrédients");
				const parts = ing
					.split(/\s*(?:\+| OU | ou )\s*/i)
					.filter(Boolean);

				const ingHtml = parts
					.map((p) => {
						const qualityMatch = p.match(
							/\s*\((Spécial|Special|Rare)\)\s*$/i,
						);
						const ingredientName = qualityMatch
							? p.slice(0, qualityMatch.index).trim()
							: p.trim();

						const quality = qualityMatch ? qualityMatch[1] : "";
						const cls = quality ? qualityClass(quality) : "";
						const icons = ingredientImages(ingredientName);

						const iconHtml = icons
							.map(
								(icon) =>
									`<img loading="lazy" src="${esc(icon)}" alt="">`,
							)
							.join("");

						const displayName = `${ingredientName}${quality ? ` (${quality})` : ""}`;

						return `<span class="ingredient ${cls}">${iconHtml}${esc(displayName.replace(/Dough/gi, "Sous"))}</span>`;
					})
					.join("");
				return `<tr><td>${itemCell(r.icon, r.name)}</td><td><span class="pill ${qualityClass(r.category)}">${esc(r.category)}</span></td><td>${r.cookware ? `🍲 ${esc(r.cookware)}` : ""}</td><td><div class="ingredients">${ingHtml || '<span class="muted">Non renseigné</span>'}</div></td><td>${esc(r.price)}</td></tr>`;
			})
			.join("");
		$("#tableHost").innerHTML = table(
			[
				"Recette",
				"Catégorie",
				"Ustensile",
				"Ingrédients",
				"Prix de vente",
			],
			rows,
		);
	}
	$("#status").textContent =
		`${count} résultat${count > 1 ? "s" : ""} · ${state.tab === "creatures" ? "Créatures" : state.tab === "flowers" ? "Fleurs" : state.tab === "crops" ? "Cultures" : "Recettes"} · Source : Miracle Parade`;
}
async function get(path) {
	const r = await fetch(API + path);
	if (!r.ok) throw Error(`${path} (${r.status})`);
	return r.json();
}
function arr(d) {
	if (Array.isArray(d)) return d;
	for (const k of ["items", "results", "entries", "entities", "data", "rows"])
		if (Array.isArray(d?.[k])) return d[k];
	return [];
}
async function loadEntities(ids) {
	ids = [...new Set(ids.filter(Boolean))];
	for (let i = 0; i < ids.length; i += 200) {
		const chunk = ids.slice(i, i + 200);
		try {
			const d = await get(
				"/entities?ids=" + encodeURIComponent(chunk.join(",")),
			);
			for (const e of arr(d)) state.entities[e.id] = e;
		} catch (e) {
			console.warn("Entities", e);
		}
	}
}
async function load() {
	if (state.busy) return;
	state.busy = true;
	$("#status").textContent = "Chargement des quatre catalogues…";
	$("#tableHost").innerHTML = "";
	try {
		const [critters, crops, recipes, cook, flowers] = await Promise.all([
			get("/critter?limit=1000&locale=fra"),
			get("/crop?limit=1000&locale=fra"),
			get("/recipe?limit=1000&locale=fra"),
			get("/datasets/cooking"),
			get("/datasets/flower-breeding"),
		]);
		state.data.creatures = arr(critters);
		state.data.crops = arr(crops).filter((x) => extra(x, "Culture"));
		state.data.recipes =
			(cook.sections || []).find((s) => s.id === "dishes")?.rows || [];
		state.recipeDetails = Object.fromEntries(
			arr(recipes).map((x) => [x.id, x]),
		);
		const sec = flowers.sections || [];
		state.flowerPairs = sec.find((s) => s.id === "pairs")?.rows || [];
		state.flowerColours = sec.find((s) => s.id === "colours")?.rows || [];
		const refs = [];
		for (const r of state.flowerColours) {
			const c = objRef(r.colour);
			if (c?.ref) refs.push(c.ref);
		}
		for (const p of state.flowerPairs)
			for (const k of ["parentA", "parentB", "result"]) {
				const o = objRef(p[k]);
				if (o?.ref) refs.push(o.ref);
			}
		refs.push(
			"forage.30215",
			"forage.2000050",
			"forage.2000051",
			"forage.2000052",
			"forage.50130",
			"forage.30161",
			"forage.30265",
			"forage.120068",
		);
		await loadEntities(refs);
		try {
			const icons = await get("/icons?group=forage&lang=fra");
			state.iconCatalog = arr(icons);
		} catch (e) {
			console.warn("Catalogue d’icônes indisponible", e);
		}
	} catch (e) {
		console.error(e);
		$("#status").textContent =
			"Impossible de charger les données : " +
			e.message +
			". Ouvre le catalogue depuis un serveur local ou vérifie la connexion à Miracle Parade.";
		state.busy = false;
		return;
	}
	state.busy = false;
	refresh();
}
function refresh() {
	const map = {
		creatures: creatureRows(),
		flowers: flowerRows(),
		crops: cropRows(),
		recipes: recipeRows(),
	};
	const field = {
		creatures: "category",
		flowers: "species",
		crops: "species",
		recipes: "category",
	}[state.tab];
	populateFilter(map[state.tab], field);
	render();
}
document.querySelectorAll(".tab").forEach((b) =>
	b.addEventListener("click", () => {
		document
			.querySelectorAll(".tab")
			.forEach((t) => t.classList.remove("active"));
		b.classList.add("active");
		state.tab = b.dataset.tab;
		$("#search").value = "";
		refresh();
	}),
);
$("#search").addEventListener("input", render);
$("#filter").addEventListener("change", render);
$("#reload").addEventListener("click", load);
load();
