# CLAUDE.md – pravidla vývoje Ondra a Laura Craft

Hra pro čtyřleté dítě. Každá změna se posuzuje otázkou: **„Zvládne to samo
čtyřleté dítě na iPadu, bez čtení a bez frustrace?“**

## Příkazy

```bash
npm install          # závislosti
npm run dev          # vývojový server (http://localhost:5173)
npm run build        # typecheck + produkční build do dist/
npm run preview      # náhled buildu (včetně service workeru)
npm test             # unit testy (Vitest)
npm run test:e2e     # smoke test v Chromiu (Playwright) – vyžaduje build
npm run lint         # tsc --noEmit
```

Před commitem vždy: `npm run lint && npm test && npm run build`.

## Architektura (podrobně v PLAN.md)

- `src/game/` – **čistá logika**. Nesmí importovat `three`, React ani DOM API
  (výjimka: `storage.ts` přes injektovaný `Storage`). Vše zde má unit testy.
- `src/render/` – jediné místo, kde se používá Three.js.
- `src/controller/GameController.ts` – jediný „mozek“, který propojuje vstup,
  logiku, render, zvuk a ukládání. React s ním mluví přes `subscribe/getSnapshot`.
- `src/ui/` – React komponenty bez herní logiky.
- `src/i18n/cs.ts` – **všechny** texty a hlášky. Žádné řetězce natvrdo v komponentách.
  Každý nový text patří i do `src/i18n/en.ts` (TypeScript hlídá, že nic nechybí). `CS` je živá vazba
  na aktuální jazyk – čti ho vždy až při použití (ne do konstanty při načtení modulu).

## Pravidla obsahu (nepřekročitelná)

- Žádné příšery, násilí, zbraně, umírání, ztráta životů, časový stres, odpočty.
- Žádné nákupy, reklamy, registrace, analytika, externí API ani síťové požadavky
  (kromě statických souborů aplikace).
- Žádné originální Minecraft assety, názvy bloků, zvuky ani loga. Textury se
  generují v `render/textures.ts`.
- Žádné návykové mechaniky: denní odměny, série (streaky), náhodné odměny,
  žebříčky, notifikace.
- Chyba se nikdy netrestá – jen jemná nápověda („Zkus…“). Odměny jen pozitivní.

## Pravidla UX pro předškoláky

- Dotykové cíle ≥ 64 px (minimálně 56 px na malém iPhonu).
- Minimum textu; každý pokyn musí jít i hlasem a ikonou.
- Rodičovské funkce jen za rodičovskou bránou (`ParentGate`).
- Destruktivní akce (reset světa) jen v rodičovské zóně a s potvrzením.
  Výjimka (přání rodiče): „Prázdná louka“ je i v menu Stavitele – s velkým obrázkovým
  potvrzením ✔/✖ a hlasem, protože ve výchozím světě není na šablony místo.
  Druhá výjimka: po vykopání pokladu (konec hry) „Nové dobrodružství“ – také jen s velkým ✔/✖ a hlasem.
- Režimy vpravo: panáček (chození, výchozí po spuštění), prst (jen ťukání na věci – nic se
  nestaví ani nechodí), kladivo (stavění z kostek), hrad (Stavitel). Hledací úkoly a čísla
  přepnou na prst, stavěcí úkoly na kladivo. Hledanou věc stačí trefit „kousek vedle“
  (i číslo nad koulí nebo třpytku) – `missionTargetNear` – a to v jakémkoli režimu.
- Respektovat `safe-area-inset-*`, zakázat zoom stránky, long-press menu a výběr textu.
- Nová mise musí mít: úvodní ukázku, hlasový úvod, průběh, nápovědu, oslavu.

## Konvence kódu

- TypeScript `strict`. Žádné `any` bez komentáře proč.
- Souřadnice kostek jako `Vec3 = { x, y, z }`, klíč v mapě `"x,y,z"` (`keyOf`).
- Nové typy kostek přidávej do `BLOCKS` v `blocks.ts` a textury do `textures.ts`;
  index typu se ukládá do LocalStorage – **nikdy neměň pořadí existujících**, jen přidávej na konec.
- Změna formátu uložených dat ⇒ zvýšit `SAVE_VERSION` a doplnit migraci v `storage.ts`.
- Nové mise: přidat do `MISSIONS` v `missions.ts` (čistý reducer), texty do `cs.ts`,
  ukázku do `ui/MissionDemo.tsx`, testy do `missions.test.ts`.
- Postavičky chodí jen po cestě z `findPath` (žádné teleporty ani lezení po zdech).
  Stavby ve výchozím světě musí jít vidět a „ťuknout“ z kamery (45°) – vysoké zdi
  kolem malého prostoru ho schovají; ověř smoke testem.
- Svítící místa (ghosty z `effects.setGhosts`) jsou klikací: ťuknutí položí kostku přímo do nich
  (i „ve vzduchu“). Když je cíl mise schovaný za hradem, natoč na něj kameru (`view.focusOn`).
- Nová šablona Stavitele: `game/templates.ts` (max ~30 kostek, `entrance` musí vést na pevnou zem),
  název a hlas do `cs.ts` (`builder`), emoji do `ui/Overlays.tsx` a `ui/Hud.tsx`.
- Nová úloha do beden s otazníkem: rozšířit `quiz.ts` (data), `cs.ts` (hlas) a `ui/QuizOverlay.tsx`.
- Světy: definice v `game/worlds.ts` (`WorldDef`, `WORLD_IDS`, `UNLOCKED_BY`), mise mají `world`
  (5 na svět). Formát uložení v4 ukládá každý svět zvlášť. Přechod mezi světy jen loďkou (postavy k ní dojdou).
- Frený je ve všech světech (`animals` ve `WorldDef`) a chodí za dětmi (`game/follow.ts`, `followTick`);
  nové světy ho musí mít také. Vlastní akce (domeček, pohlazení) ho zastaví přes `rest()`.
- Mise se svítícími místy přidávej do `PLAN_MISSIONS`, hledací do `SEARCH` (`missions.ts`) – ovladač je obslouží sám.
- Minihry s kreslením (tečky, krasobruslení) mají nápovědu při nečinnosti: čekat → zvýraznit → ukázat.
- Minihry postav: `NPC_GAME` v ovladači (postava → overlay). Hra musí mít ✖, 🔄 a po výhře velké ✔; žádná prohra.
  Výjimka (přání rodiče): „Čertíci ve sněhu“ (`game/whack.ts`) – ťuknutí na anděla ubere hvězdičku, na Mikuláše
  vrátí hvězdičky na nulu; jen jemný hlas, žádná obrazovka prohry. Čertík je veselý, bez vidlí a strašení.
  „Zoubky září“ (`game/teeth.ts`): Kazík je malý, veselý a nezbedný (přání rodiče) – nic strašidelného, kazy jen čekají na vyčištění.
  Lukostřelba má výběr hry (`ui/ArcheryGame.tsx`): terč, nebo „Létající balónky“ (`game/balloons.ts`, kreslení `ui/BalloonArchery.tsx`,
  společné kreslení luku v `ui/archeryDraw.ts`). Šípy jen s přísavkou, balónky „prásknou“; opička a Santa po zásahu nic neztrácí.
  Santa (Pirátský ostrov, `ui/SantaGames.tsx`): výběr ze 3 her – oprava saní (`game/sleighFix.ts`), závod na saních
  (`game/sleighRace.ts`, náraz jen odhodí na volnou stopu), xylofon Rolničky (`game/xylophone.ts`, tóny přes `playNote`).
  Sobi jsou zvířátka `reindeer`/`reindeer2` (toulají se), rozbité saně jsou ozdoba `sleigh` (ťuknutí pošle dítě k Santovi).
- Postavy/novinky „od určitého dne“: pole `from: 'RRRR-MM-DD'` u `NpcSpec`/`PropSpec`/`AnimalSpec`/`NewsItem` (`game/dates.ts`,
  Santa Klaus od `SANTA_FROM` = 6. 12. 2026). V testech `?test` jsou vidět vždy; česky vždy „Santa Klaus“.
- Nová postava ⇒ přidat záznam NA KONEC `NEWS` (`game/news.ts`), větu do `news.items` (`cs.ts`, `en.ts`)
  a obrázek do `NPC_PIC` (`ui/NpcPics.tsx`). Okno „Nová postava!“ se pak samo ukáže při prvních 5 spuštěních
  (počítadlo v LocalStorage pod `ondacraft:news`, mimo uložení hry; v testech `?test` se neukazuje).
- Postava s vlastním pozdravem pro Lauru/Ondru (Zoubková víla): `helloLaura`/`helloOndra` v `cs.ts`, výběr v `openNpcGame`.
- Kostlivec a piráti jen přátelští a veselí (žádné lebky se zkříženými hnáty, zbraně, strašení); „lodní bitva“ = barvy.
- Postavy v novém světě jen vlastní – žádná jména ani vzhled postav z filmů/her (Disney apod.).
- Výkon: kostky jen přes `InstancedMesh`, žádné stíny, `pixelRatio ≤ 2`, render
  jen když je něco „dirty“ nebo běží animace.
