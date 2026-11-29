# Localization

Bezeg offers Slovenian and English through the shared header language selector. Slovenian is the first-visit default; an explicit browser-local preference is stored separately under `bezeg-language`. Unsupported preferences fall back to Slovenian. When preference storage is inaccessible, the selected language works for the session and a notice explains that it cannot be remembered.

## Contributor workflow

The [source spec](specs/localization.md) records the agreed behavior. `src/localization/sl.ts` defines the message keys and interpolation parameters; `en.ts` supplies the same keys. `src/localization/index.ts` owns selection, lookup, structured messages/errors, subscriptions, and export locking. `LanguageSelector.tsx` supplies the shared control.

New graph-declaration text lives in per-family fragments, `src/localization/fragments/<family>.ts` ([ADR 0066](adr/0066-catalog-fragments-for-declarations.md)): each exports `{sl, en}` with `en` checked against `sl`'s keys, is listed in `fragments/index.ts`, and is spread into `sl.ts` and `en.ts`, so a string may be found in either place and keys must not repeat across them (a unit test checks).

1. Add a stable, descriptive key and Slovenian message to `sl.ts`, and the English translation to `en.ts`. Keep keys stable when revising wording. Existing extraction-generated suffixes distinguish messages that currently have different Slovenian wording.
2. Use `t('key')` for display text, or `t('key', {value0: value})` for a parameterized message. The parameter names come from the catalog and are type checked. Both catalogs must use identical placeholders. This is a known recurring TypeScript failure point: after adding or changing a key, TS2345 can report that a tuple such as `['guided_lesson_calculation']` is not assignable to `TranslationArguments` when the call shape no longer matches the Slovenian catalog. Inspect the `sl.ts` placeholders and correct the call; do not weaken the type or cast the call.
3. Functional components obtain `t` with `const t = useT()`, which subscribes them to language changes, including behind `React.memo`. Use `useLanguage()` only when a component reads `language`, `persistenceFailed`, `exporting` or `exportFailed`. Graph controllers and plain functions keep the module-level `t` and must not call hooks: `GraphHost` subscribes with `useT()` and re-renders the controller's panels on a switch, and board text that must re-translate registers `onLanguageChange`. Route titles use getters so their text is resolved when displayed rather than at module initialization.
4. Services return structured `message(...)` values or throw `LocalizedError`. Keep the error object in React state and read its message when displaying it; storing translated text would freeze its language. Nested messages allow validation details to translate while technical identifiers stay intact.
5. Keep component keys, route paths, option values, stored keys, curve DTO identifiers, mathematical symbols, and user-authored names independent of translated text. Never translate a user-written preset name.
6. Run the localization tests, applicable integration checks, `npx tsc --noEmit --pretty false`, and the production build. Treat a clean typecheck as a required checkpoint before continuing development after localization edits. `scripts/localization/inventory.cjs` is a source-inspection aid, not proof of coverage: it includes some technical strings and does not classify every one-word string.

## Switching and exports

Language-only React updates preserve mounted controls and boards. Graph update lifecycles that formerly regenerated constructions now skip updates when props and state are unchanged. Command rendering does not initialize polynomial preview points; previews are created when requested. A locale change must not advance the mathematical cache or recreate geometry solely to translate text.

Displayed numbers, including board text and axis tick labels, use a decimal comma in Slovenian and a point in English, with the same precision; a language switch redraws tick labels through a full board update, not by recreating geometry. Figure exports use the selected language; the mathematical board labels are predominantly notation and stay unchanged. Single and batch export hold an explicit language lock until completion or failure. Figure controls prevent overlapping captures. Batch capture awaits each PNG before building its ZIP; the existing preset-remount path uses a short settling delay, so scene timing and MathJax fidelity still require browser review.

The static document initially declares Slovenian, and runtime selection updates its language. The JavaScript-disabled notice includes both languages; it cannot use the runtime selector. Route paths and preset contracts are unchanged. No backend, language URL parameter, or automatic browser-language detection is introduced.

## Approved mathematical terminology

| Slovenian wording | English wording |
| --- | --- |
| Bézierjeva krivulja | Bézier curve |
| racionalna Bézierjeva krivulja | rational Bézier curve |
| Bernsteinovi polinomi | Bernstein polynomials |
| kontrolna točka | control point |
| kontrolni poligon | control polygon |
| konveksna ovojnica | convex hull |
| trk; zaznavanje trkov; kandidatni par | collision; collision detection; candidate pair (collision playground, [sources](specs/collision-playground.md#terms-settled-in-cp6-by-choosing-new-terms)) |
| pometanje in obrezovanje; groba faza; natančna faza | sweep and prune; broad phase; narrow phase |
| očrtani pravokotnik | bounding box (not *škatla*, which is the probability box) |
| prvotna krivulja | original curve (the dashed reference of the affine route before any transformation; not *izhodiščna*, which reads as the origin; chosen by reuse of *prvoten*, no external source) |
| subdivizija | subdivision |
| zaporedna subdivizija | repeated subdivision |
| ekstrapolacija | extrapolation |
| višanje stopnje / dvigni stopnjo | degree elevation / elevate degree |
| skrči | shorten |
| zlepek | spline |
| stopnja zveznosti | continuity order |
| parametrizacija | parametrization |
| utežena parametrizacija | weighted parametrization |
| enakomerna parametrizacija | uniform parametrization |
| hodograf | hodograph |
| odmik krivulje | curve offset (PH routes) |
| vzporednica, vzporedna krivulja | offset curve (the `curve-offset` Demonstration and its lesson) |
| ost | cusp |
| faktor hitrosti | speed factor (\(1+d\kappa\)) |
| prednastavitev | preset |
| Bézierjeve krpe | Bézier patches (family) |
| Bézierjeva krpa | Bézier patch |
| tenzorska Bézierjeva krpa | tensor-product Bézier patch |
| trikotna Bézierjeva krpa | triangular Bézier patch |
| kontrolna mreža | control net |
| robna krivulja | boundary curve |
| čajnik iz Utaha | Utah teapot |
| izoparametrična krivulja | isoparametric curve (iso-curve) |
| baricentrične koordinate | barycentric coordinates |
| Bernsteinova utež točke | Bernstein weight of a control point |
| polparameter ℓ | semi-latus rectum (conic focal view; standard in Slovenian conic teaching, "parameter" alone is the full latus rectum 2ℓ) |
| utež w₁ (Bézierjevega loka) | weight (matches the existing "utež" for rational Bézier weights) |
| teme / stransko teme | vertex / co-vertex (conic) |
| azimut / višinski kot | azimuth / elevation (camera) |
| mešani odvod | twist (mixed partial derivative) |
| točka / kotna točka / gladka točka | anchor point / corner point / smooth point (drawing playground) |
| ročica | handle (drawing playground) |
| odsek | segment of the drawing (one cubic Bézier piece; drawing playground) |
| stik | joint (where two segments meet; drawing playground) |
| Poglej pod površje | Look underneath (drawing playground mode) |
| oblika | shape (drawing playground) |
| konjugirano število | conjugate (complex numbers) |
| obratna vrednost | reciprocal \(1/z\) (complex numbers) |
| inverzija v krožnici | circle inversion |
| enotska krožnica | unit circle |
| radian | radian (unit of angle; the angle equals the arc length on the unit circle); TR1 |
| kotne funkcije | trigonometric functions (PIK §4.10.9 title); TR1 |
| adicijski izreki | addition formulas for sine and cosine (PIK §4.10.9); TR2 |
| lok | arc of the unit circle (PIK §4.6 "nad istim lokom"); TR1 |
| kvadrant | quadrant of the plane; TR1 readout |
| predznaka | signs of cosine and sine (dual form: two quantities); TR1 readout |
| lega | position of the point on the circle (quadrant or axis); TR1 readout |
| zrcalna slika čez izhodišče | reflection in the origin (central reflection; extends *zrcalna slika čez os*); TR2 |
| krožnica inverzije | circle of inversion |
| količnik | quotient \(w/z\) |
| linearna preslikava | linear map |
| matrika | matrix |
| slika baze | image of the basis |
| determinanta | determinant |
| predznačena ploščina | signed area |
| implicitna oblika | implicit form of the equation of a line \(ax+by=c\); L1 |
| eksplicitna oblika | explicit form \(y=kx+n\) (the graph of a function); L1 |
| odsekovna oblika | intercept form \(x/m+y/n=1\); L1 |
| dvotočkovna oblika | two-point form of the equation of a line; L1 |
| smerni koeficient | slope \(k\); L1 |
| normalni vektor | normal vector of a line, \((a,b)\) of \(ax+by=c\); L2 |
| smerni vektor | direction vector of a line; L2 |
| skalarni produkt | dot product, zero for perpendicular normals; L2 |
| lega premic | relative position of two lines (parallel, perpendicular, coincident, neither); L2 |
| kot med premicama | angle between two lines (the acute or right angle, 0 to 90 degrees); L3. Not in the README term table: plain words chosen by the content worker, handler-unreviewed |
| razdalja točke od premice | distance from a point to a line (length of the segment to the foot of the perpendicular); L4, handler-unreviewed |
| nožišče pravokotnice | foot of the perpendicular from a point to a line (L4; the same notion as *nožišče* in triangle geometry), handler-unreviewed |
| pravokotna projekcija | orthogonal projection (of a vector on the normal), L4, handler-unreviewed |
| presečišče (dveh premic; premice in krožnice) | intersection (point common to two figures); L5 and the analytic-lines chapter, handler-unreviewed |
| sekanta; tangenta (krožnice); diskriminanta \(\Delta\) | secant (a line meeting a circle in two points); tangent (one point); discriminant \(\Delta=(a^2+b^2)r^2-(ac_x+bc_y-c)^2\) of the line and circle system (L5), handler-unreviewed |
| Cramerjevo pravilo | Cramer's rule for the intersection of two lines (analytic-lines chapter), handler-unreviewed |
| izometrija | isometry, a map of the plane that keeps distances (isometries L1, L2) |
| togi premik | rigid motion, an orientation-keeping isometry, also the general word for any of the four kinds; L2 |
| vzporedni premik | translation; L1, L2 |
| zrcalo; zrcaljenje | mirror; reflection in a mirror; L1, L2 |
| vrtež | rotation about a centre; L1, L2 |
| zrcalni zdrs | glide reflection (reflection and translation along the axis); L2 |
| negibna točka | fixed point of a map; L2 |
| središčni razteg | central dilation (homothety) with a centre and a ratio *k*; isometries L3. Not in the README term table: descriptive term chosen by the content worker, handler-unreviewed |
| perioda 2; verjetnost, da interval pokrije pravo sredino (točno) | period 2 of a Markov chain that alternates between its states; exact coverage probability of a confidence interval (randomness graph readouts, Batch C), handler-unreviewed |
| razmerje raztega | ratio *k* of a dilation (a multiple of 1/4 in the lesson); L3, handler-unreviewed |
| podobnost | similarity, a dilation composed with an isometry (keeps angles and ratios of lengths); L3, handler-unreviewed |
| razmerje dolžin; razmerje ploščin | ratio of lengths (|k|); ratio of areas (k squared) of image and motif; L3, handler-unreviewed |
| polobrat | half-turn, a rotation by 180 degrees (dilation with k = -1); L3, handler-unreviewed |
| rozeta | rosette, a figure fixed by a finite set of motions about a centre (the chapter calls it by its group); L4, handler-unreviewed |
| ciklična grupa C_n; diedrska grupa D_n | cyclic group of the n rotations; dihedral group of 2n motions with mirrors; L4, handler-unreviewed |
| friz; frizna grupa | frieze pattern; frieze group (the closed set of symmetries of a frieze); L5, handler-unreviewed |
| perioda | period L of a frieze, the shortest translation along the line of the pattern; L5. The word already means the cycle length in the recursion lessons; handler-unreviewed here |
| potenčna premica; potenčno središče | radical axis; radical centre (CG1, CG2). Built on the existing *potenca*; glossed on first use, unreviewed |
| Talesova krožnica | Thales circle, the circle over a diameter (CG1). From the existing *Talesov izrek* |
| tetiva dotikališč | chord of contact, the segment joining the two points of contact (CG1). Built on *tetiva* and *točka dotika* |
| krožnice z isto potenčno premico | coaxal circles (CG2). Handler 11 decision: a descriptive phrase used everywhere; *soosne krožnice* was rejected because it reads as "sharing an axis of symmetry", and no established Slovenian term was verified |
| sosrediščni krožnici | concentric circles, which have no radical axis (CG2); taken from the existing wording in `sl.ts` |
| Apolonijeva krožnica | Apollonius circle, the set of points with a fixed ratio of distances to two points (CG3). Standard form of the name; handler-unreviewed |
| notranja, zunanja delilna točka | internal, external division point of a segment with a given ratio (CG3); handler-unreviewed |
| skupna tangenta (zunanja, notranja) | common tangent (external, internal) of two circles (CG4). Transparent wording; handler-unreviewed |
| središče raztega (zunanje, notranje) | centre of similarity (external, internal) of two circles (CG4). From the school *središčni razteg*; handler-unreviewed |
| orientacija ohranjena / obrnjena | orientation kept / reversed |
| pravilni n-kotnik; oglišče; stopnja n | regular n-gon; vertex; degree n (roots of z^n = w) |
| preizkusna točka | test point (roots graph) |
| n-ti koren; koren enote | nth root; root of unity (complex maps, F2b) |
| Geometrija ravnine | Plane geometry (family; triangle geometry, F2b) |
| znamenite točke trikotnika | notable points of a triangle (triangle geometry, F2b) |
| obodni kot | inscribed angle (triangle geometry, F2b) |
| Talesov izrek | Thales' theorem (triangle geometry, F2b) |
| Eulerjeva premica | Euler line (triangle geometry, F2b) |
| krožnica devetih točk | nine-point circle (triangle geometry, F2b) |
| Simsonova premica | Simson line (triangle geometry, 07 F2b) |
| inverzija | inversion (triangle geometry, 08 F2b) |
| središče inverzije | centre of inversion (triangle geometry, 08 F2b) |
| potenca točke na krožnico | power of a point with respect to a circle (triangle geometry, 08 F2b) |
| posplošena krožnica | generalised circle (circle or line) (triangle geometry, 08 F2b) |
| nožišče | foot of a perpendicular (pedal point) (triangle geometry, 07 F2b) |
| nožiščni trikotnik | pedal triangle (triangle geometry, 07 F2b) |
| nosilka stranice | side line (line carrying a side) (triangle geometry, 07 F2b) |
| geometrija trikotnika in inverzija | triangle geometry and inversion (chapter title; only notable points and inscribed angle are published so far) |
| težišče; višinska točka | centroid; orthocentre (triangle geometry chapter) |
| središče očrtane krožnice; središče včrtane krožnice | circumcentre; incentre (triangle geometry chapter; the PIK formula sheet says *očrtan krog*, the app keeps *krožnica*) |
| središčni kot | central angle (triangle geometry chapter) |
| ostrokotni / pravokotni / topokotni trikotnik | acute / right / obtuse triangle (triangle geometry chapter) |
| izrojen trikotnik | degenerate triangle, glossed as *oglišča ležijo na isti premici* (triangle geometry chapter) |
| glavni argument; glavni koren | principal argument in \((-\pi,\pi]\); principal root \(z_0\) (complex maps chapter) |
| obratna vrednost; inverzija v krožnici | reciprocal; circle inversion (complex maps chapter; involution that reverses orientation) |
| premonosna ploskev | ruled surface (Coons patch, D4; sl.wikipedia "Premonosna ploskev") |
| tangentna (Newtonova) metoda | Newton's (tangent) method (numerical methods N1, N2; FMF syllabus wording "tangentna metoda") |
| sekantna metoda | secant method (numerical methods N3; FMF syllabus wording) |
| približek | iterate (a member of an iteration; already used by the fixed-point lesson, "naslednji približek"; "iterat" is not used) |
| začetni približek | start of an iteration (x₀; the second secant start is "drugi začetni približek") |
| Fourierova vrsta; delna vsota Sₙ | Fourier series; partial sum (Fourier series F2a graph; "vrsta" as in the Taylor prompt, "delna vsota" is the standard FMF wording) |
| število harmonikov N | number of harmonics N (Fourier series F2a). Not "stopnja" (Taylor, a polynomial degree) and not "indeks" (uniform convergence, an index of a sequence): N counts the sine terms of the sum, so the count is named; a harmonic is "harmonik" (genitive plural "harmonikov") |
| pravokotni val; žagasti val | square wave; sawtooth wave (Fourier series F2a examples; "žagasti" is the established adjective for the saw shape) |
| Gibbsov pojav; vrh pri \(\pi/(N+1)\) | Gibbs phenomenon; the peak of the overshoot at \(\pi/(N+1)\) (Fourier series F2a; "vrh" is the board label for the maximum of the sum) |
| spekter koeficientov | spectrum of coefficients: the bars of \(a_k\) and \(b_k\) (Fourier series 05 F2a; FMF notes say "amplitudni spekter" for the amplitude sequence, which these bars are not). Sources in the Fourier spec terms table |
| Parsevalova identiteta; Parsevalova vsota | Parseval's identity; Parseval sum \(a_0^2/2+\sum_{k\le K}(a_k^2+b_k^2)\) (Fourier series 05 F2a; "identiteta" as in the FMF Analiza 4 problem book, not "enakost" or "enačba") |
| integral kvadrata \((1/\pi)\int f^2\) | integral of the square (Fourier series 05 F2a). Not "povprečje kvadrata" or "srednja kvadratna vrednost": over \([-\pi,\pi]\) it is twice the mean of \(f^2\) |
| premik (znotraj / zunaj) | shift (inside f: horizontal, c; outside f: vertical, d); school function graphs S1. "prenos" is not used |
| raztegnitev (znotraj / zunaj) | stretch (inside f: horizontal, b; outside f: vertical, a); S1 |
| zrcaljenje (čez os x / čez premico x = c) | reflection (negative a: about the x-axis; negative b: about the line x = c); S1 |
| osnovna funkcija | base function f of a transformation (S1); the faint copy of its graph is "osnovni graf" |
| označena točka | the marked (tracked) point (u, f(u)) of the base graph and its image (S1) |
| obnašanje v neskončnosti | end behaviour of a polynomial (limits at x → −∞ and x → +∞, from the sign of k and the parity of the degree); school function graphs S3. Built from the usual "obnašanje" (behaviour) with "v neskončnosti", the phrase used for limits at infinity |
| enojna / dvojna / trojna ničla | simple / double / triple zero (multiplicity 1 / 2 / 3); S3. Numerals "enojna, dvojna, trojna" are the standard Slovenian multiplicity adjectives; "večkratnost" is the noun for multiplicity |
| presečišče z osjo y | y-intercept, the point (0, p(0)); S3. Matches the existing "seka os y" (crosses the y-axis) |
| inverzna funkcija | inverse function (S2); its graph is the reflection of the graph in the line y = x ("zrcaljenje čez premico y = x"); the point P and its mirror P′ swap coordinates |
| logaritem z osnovo a | logarithm to base a (S2); \(\log_a\) inverts \(a^x\), "naravni logaritem" for \(\ln\). x² is offered only as a "zožitev" (restriction) to x ≥ 0, so that it is one-to-one ("povratno enolična") |
| Delaunayeva triangulacija | Delaunay triangulation (computational geometry, Delaunay flips graph; "Delaunayeva" as in Slovenian usage of the surname adjective, like *Bézierjeva*; no empty-circle wording in the panel title) |
| obalna črta / krožni dogodek / lažni alarm | beach line / circle event / false alarm (Fortune's algorithm; "obalna črta" is the beach line as a shoreline, "krožni dogodek" the event at a circle's lowest point, "lažni alarm" a scheduled circle event that is cancelled) |
| neustrezen rob; ustrezen rob | illegal edge; legal edge (Delaunay flips: the edge fails the empty circumcircle test and is flipped; "neustrezen" is a transparent plain-language gloss, the English term is shown in the lesson) |
| preizkus krožnice | incircle test (the sign of the incircle determinant: +, point inside the circle; −, outside; 0, on it) |
| kocirkularne točke | cocircular points (four points on one circle: determinant 0, both diagonals legal, the Delaunay triangulation is not unique) |
| števec; imenovalec | numerator; denominator (rational function graph, S4). The standard school words for the parts of a fraction, also used for the polynomials \(p\) and \(q\) of \(f=p/q\) |
| okrajšani ulomek | reduced fraction (S4): the fraction after the common factors are cancelled ("krajšanje ulomkov" is the school term) |
| ostanek (pri deljenju polinomov) | remainder \(r\) of the polynomial division \(p=s\,q+r\) (S4); the standard school word, the quotient is "količnik" |
| pol (racionalne funkcije) | pole of a rational function: a zero of the reduced denominator (S4). Standard school term (F0 term table in `docs/tasks/school-function-graphs/README.md`); the unrelated "pol in polara" of the conics chapter always carries "polara" |
| luknja (odpravljiva nezveznost) | hole (removable discontinuity) at a cancelled common zero (S4). "luknja" is the plain-language gloss, shown with the textbook term "odpravljiva nezveznost" |
| navpična / vodoravna / poševna asimptota | vertical / horizontal / oblique asymptote (S4); the usual school adjectives ("poševna" as for "poševna asimptota" in gimnazija textbooks) |
| kombinatorika; kombinatorično drevo | combinatorics; counting tree (CB1, CB2). PIK §4.15, as decided in the combinatorics task table; the chapter and CB2 use both |
| osnovni izrek kombinatorike | product rule (CB2). PIK §4.15; the pravilo vsote (sum rule) is not used until Batch B |
| permutacija; variacija; kombinacija | permutation; variation; combination (CB2). PIK §4.15; "permutacije s ponavljanjem" (MISSISSIPPI, CB2) and "variacije s ponavljanjem" are the same words with *s ponavljanjem*; "kombinacije s ponavljanjem" only named as the graph's fourth kind, not derived |
| binomski simbol; Pascalov trikotnik | binomial coefficient \(\binom nk\), read "n nad k" (CB1, CB2); Pascal's triangle (CB1). PIK §4.15; the readout writes "(n nad k)" |
| pot po mreži | lattice path, a route of right (D) and up (G) steps (CB1). Transparent wording, no source shows *monotona pot*; CB1 step 1 glosses it as "eno polje desno (D) ali gor (G)". Route letters D and G in sl, R and U in en |
| Pascalova identiteta | Pascal's identity \(\binom nk=\binom{n-1}{k-1}+\binom{n-1}{k}\) (CB3). Standard name; handler-unreviewed |
| izmenična vsota; hokejska palica; utež | alternating sum \(\sum(-1)^k\binom nk\) (CB5); hockey stick, the sum along a diagonal of Pascal's triangle (the graph and the lesson write "vsota po diagonali", the chapter adds the name *hokejska palica*); weight, the term \(\binom nk t^k(1-t)^{n-k}\) of a row (CB5; the graph's own word *utež*, as in the Bernstein weights). Handler-unreviewed |
| binomski izrek; niz črk | binomial theorem (PIK §4.15); string of letters, one choice of a or b per factor (CB4). *Niz* is the school word for a sequence of symbols; handler-unreviewed |
| hitrost; velikost hitrosti; pospešek (kinematika) | velocity (vector); speed; acceleration (KN1, KN2). Existing words from the kinematics term table (`docs/tasks/kinematics/README.md`); the readout writes the vector as (x; y) m/s and the length as \(|v|\) |
| tangentni, normalni pospešek | tangential, normal acceleration \(a_T\), \(a_N\) (KN2). Standard; the graph draws them dotted and with long dashes (*dolge črtice*, distinct from the dashed *črtkano* acceleration) |
| primerjalna točka | reference point (KN2): the uniformly circling comparison point, drawn as a square; plain description |
| enakomerno kroženje; kotna hitrost; poševni met | uniform circular motion; angular velocity; projectile motion (KN1 step 6 names the motions of the Motion list; KN2 uses the first two). Standard school-physics words |
| špica (cikloide) | cusp of the cycloid (KN1 step 5), the point of velocity 0; the graph status says *Hitrost je 0 ali skoraj 0* |
| domet; čas leta; največja višina; izstrelni kot | range; flight time; maximum height; launch angle (KN3). Standard school-physics words for the projectile motion; handler-unreviewed |
| obhodni čas; centripetalni pospešek | period (of revolution), the time of one full turn; centripetal acceleration (KN4, glossed *pospešek proti središču* on first mention; the spec's proposal). Standard school-physics words; handler-unreviewed |
| tir; kroglica; čas spusta | track (the curve the bead slides on); bead; descent time (MC1, MC2). Chosen in `docs/tasks/mechanical-curves/README.md`: *pot* is too general and clashes with the path of a point; *tir* is glossed once in MC1 step 1 as "krivulja, po kateri teče"; the experiments are named *Tekma* and *Tir* in the graph |
| val; seštevanje valov (superpozicija); razlika faz | wave; superposition; phase difference (WV1, WV2). Standard school physics, decided in `docs/tasks/waves/README.md`; *superpozicija* appears once in the chapter intro as the gloss of *seštevanje valov* |
| kazalec (vala); ovojnica | phasor (the rotating arrow whose horizontal projection is the wave, WV1); envelope (the curve bounding the sum, WV2). Standard |
| stoječe valovanje; vozel; hrbet | standing wave; node (a position where the sum is zero at every time); antinode (where it swings the most) (WV3). Standard school physics, decided in the spec Terms; the graph labels say *Vozli valovanja* and *Hrbti*, the lesson text quotes them as *Vozle valovanja* and *Hrbte*; handler-unreviewed |
| tavtohrona (krivulja enakih časov); krožni lok | tautochrone (the curve on which the descent time does not depend on the start); circular arc (MC3). *Tavtohrona* is the standard Greek-derived term (as *brahistohrona*), glossed by the descriptive phrase at its first use in the lesson summary and the chapter section; handler-unreviewed |
| utripanje; izničenje | beats (WV2); cancellation (WV1, equal amplitudes in opposite phase). Standard |
| cikloida; brahistohrona (krivulja najhitrejšega spusta) | cycloid; brachistochrone (MC1, MC2). *Cikloida* existing; *brahistohrona* is the standard Greek-derived term, glossed by the descriptive phrase at its first use (MC2 formula block) |
| kroglica ne zdrsne | the bead does not start sliding (MC2 step 6, the graph status for a horizontal start). The text reads it physically: there is no force along a horizontal tangent, so the bead stays where it is |
| zaporedje; člen zaporedja; rekurzivna formula; aritmetično, geometrijsko zaporedje | sequence; term; recursive formula; arithmetic, geometric sequence (RG1). PIK §4.12; the table in `docs/tasks/recursion/README.md` holds the full recursion term list |
| zaprta oblika; limita vsote | closed form (a formula for the \(n\)-th term, in contrast to the recursive rule); limit of the sum \(a_1/(1-q)\) (RG1, the graph readouts say *zaprta oblika*). Transparent standard wording |
| navadno, obrestno obrestovanje; relativna, konformna obrestna mera; čas podvojitve; zvezno obrestovanje; Eulerjevo število \(e\) | simple, compound interest; relative, conformal interest rate; doubling time; continuous compounding; Euler's number (RG3). PIK §4.12 and standard school finance wording; *zvezno obrestovanje* is transparent next to the first two and the exponential lessons use the same *Eulerjevo število* |
| odbojna negibna točka; dvojni cikel; zaprt kvadrat; izumrtje; delež kapacitete; stopnice, spirala (oblika pajkove mreže) | repelling fixed point; 2-cycle (the iterates alternate between two values; the cobweb is a closed square); extinction (the logistic orbit tends to \(0\)); share of the capacity; staircase, spiral (the two cobweb shapes) (RG2, RG4). *Negibna točka*, *pajkova mreža* and *iterat* exist (fixed-point and phase-portrait lessons); the rest are plain words chosen by the content worker, handler-unreviewed. *Naklon* is the slope \(f'(x^*)\); the lessons avoid *privlačna* as a noun and say that nearby iterates approach or move away |
| logaritem y (ime prikaza); naklon; faktor rasti; potenčni model | the \(\ln y\) panel (the points \((n,\ln y_n)\) on an ordinary vertical axis, never called a logarithmic axis); slope; growth factor \(q\); power model \(y_0n^b\) (RG5). *Naravni logaritem* and *naklon* exist; the rest are plain words chosen by the content worker, handler-unreviewed |
| seme; grb; predal; klin; relativna frekvenca; zakon velikih števil | seed; heads; slot; peg; relative frequency; law of large numbers (RS1, RS2). All in the term table of `docs/tasks/randomness/README.md` (*seme* glossed at its first use in the chapter purpose); the lesson text follows the simulation graph's own labels |
| metoda Monte Carlo; slučajni sprehod; običajno odstopanje ocene (standardna napaka); običajna širina sprehodov | the Monte Carlo method; random walk; the usual deviation of an estimate (standard error); typical width of the walks (RS3, RS4 chapter sections). *Slučajni sprehod* and *običajno odstopanje* are in the term table of `docs/tasks/randomness/README.md`; *Monte Carlo* is the proper name of the method, *običajna širina sprehodov* is the graph label `random_graph_cap_funnel`. Not in the README term table: plain words chosen by the content worker, handler-unreviewed |
| markovska veriga; stacionarna porazdelitev; druga lastna vrednost; interval zaupanja; pokrije, zgreši | Markov chain; stationary distribution; second eigenvalue; confidence interval; covers, misses (RS5, RS6 chapter sections). All in the term table of `docs/tasks/randomness/README.md` (standard terms, *pokrije* and *zgreši* plain words); handler-unreviewed |
| met (kovanca); pas 95 % | toss (of a coin); the 95 % band (the range of the number of heads in which about 95 % of runs end, RS2). Not in the README term table: plain words chosen by the content worker, handler-unreviewed |
| nivojnica; zemljevid nivojnic; gradient; linearno programiranje; kriterijska funkcija (ciljna funkcija); dopustno območje; oglišče; omejitveni pogoj; izrojeno (degenerirano) oglišče | level curve; contour map; gradient; linear programming; objective function (target function); feasible region; vertex; constraint; degenerate vertex (LS5, chapter *Nivojnice, gradient in optimizacija*). All in the term table of `docs/tasks/level-sets/README.md`; *ciljna funkcija* and *degenerirano* are glossed at first use as the README says |
| skleda; dolina; sedlo; griči (funkcije \(x^2+y^2\), \(x^2+10y^2\), \(x^2-y^2\), \(\sin x\sin y\)); sonda; tangenta nivojnice; parcialni odvod; verižno pravilo; centralna razlika | bowl; valley; saddle; hills (the four function choices of the contour map); probe (the point whose value, gradient and level set the graph reads); tangent of the level set; partial derivative; chain rule; central difference (LS1, LS2; chapter *Nivojnice, gradient in optimizacija*). Not in the README term table: plain words chosen by the content worker for the four test functions and the probe, *sedlo* and *verižno pravilo* standard; handler-unreviewed |
| polravnina; konveksen mnogokotnik; tehtano povprečje; premica cilja; optimalna daljica; sprehod po ogliščih; neomejeno območje; prazno območje | half-plane; convex polygon; weighted average; the objective line (the line \(px+qy=k\)); optimal segment (an optimum along a whole side); walk along the vertices; unbounded region; empty region (LS5). Not in the README term table: plain words chosen by the content worker, handler-unreviewed |
| gradientni spust; velikost koraka (korak \(h\)); vezni pogoj; vezani ekstrem; Lagrangeev multiplikator; dotikališče; kandidat | gradient descent; step size; constraint (the equation \(g=c\)); constrained extremum; Lagrange multiplier; touching point; candidate (a point that satisfies \(\nabla f=\lambda\nabla g\) and must be compared, LS3, LS4; chapter *Nivojnice, gradient in optimizacija*). *Gradientni spust*, *vezni pogoj*, *vezani ekstrem* and *Lagrangeev multiplikator* are in the spec term table (FMF-style, research note E9); *Lagrangeev* is used for the chapter and the lessons write *Lagrangeevi multiplikatorji* (spelling not settled by the owner); *dotikališče* and *kandidat* are plain words chosen by the content worker, handler-unreviewed |
| Moivreova formula; Eulerjeva formula; enakomerno kroženje (točke \(e^{i\theta}\)); hitrost, pospešek (točke na krožnici); delna vsota (vrste za \(\cos\theta+i\sin\theta\)) | de Moivre's formula; Euler's formula; uniform circular motion; velocity, acceleration; partial sum (complex maps M6 and M7). Decided at F0 (task 09 of complex maps): the Slovenian possessive keeps the written stem of a name ending in a silent *e* (as in *Laplaceov*); *enakomerno kroženje*, *hitrost*, *pospešek* as in kinematics; *delna vsota* standard |
| logistična preslikava; podvajanje periode; bifurkacijski diagram; negibna točka; pajkova mreža (cobweb) | logistic map; period doubling; bifurcation diagram; fixed point; cobweb (PP4, PP5, chapter *Fazni portreti in dinamični sistemi*). All in the phase-portraits README term table (UL FMF *Dinamični sistemi* usage) or the existing cobweb term |
| orbita; množitelj (negibne točke ali cikla); dvocikel, štiricikel, osemcikel; cikel dolžine \(n\); perioda; kaotični pas; okno (v kaotičnem pasu); občutljivost na začetek | orbit; multiplier (of a fixed point or a cycle); 2-cycle, 4-cycle, 8-cycle; cycle of length \(n\); period; chaotic band; window (in the chaotic band); sensitivity to the start (PP4, PP5). Not in the README term table: plain words chosen by the content worker, handler-unreviewed |
| fazni portret; fazna ravnina; ravnovesna točka; stabilno / nestabilno vozlišče; sedlo; spirala; središče (linearnega sistema); ravnina sled–determinanta; trajektorija; separatrisa; nihanje, vrtenje; energija \(H\); linearizacija | phase portrait; phase plane; equilibrium; stable / unstable node; saddle; spiral; centre (of a linear system); trace–determinant plane; trajectory; separatrix; swing, rotation; energy \(H\); linearization (PP1, PP2, chapter *Fazni portreti in dinamični sistemi*). Terms from the spec Terms table (proposals from the FMF *Mehanika 1* and *Dinamični sistemi* usage, no online research); *vozlišče* avoids *vozel* (Bézier knot). *Trajektorija* is used for the curve of a solution in the plane, *orbita* (above) for the sequence of a map and for the pendulum's closed curve. The prose words *nihanje* and *vrtenje* are plain words chosen by the content worker. Handler-unreviewed |
| Jacobijeva matrika; hiperbolična ravnovesna točka; izrek Hartman–Grobman; šibka spirala; povečava; obroč (okoli ravnovesne točke) | Jacobian (matrix of partial derivatives at an equilibrium); hyperbolic equilibrium (no eigenvalue with real part \(0\)); Hartman–Grobman theorem; weak spiral (the system \(r^{\prime}=-r^3\), \(\theta^{\prime}=1\), whose linearization is a centre); zoom (*povečava*); ring (the circle of start points around the equilibrium that the graph reads, *obroč*) (PP3, chapter *Fazni portreti in dinamični sistemi*). *Jacobijeva matrika* and *hiperbolična točka* follow the FMF *Analiza 3* and *Dinamični sistemi* usage and the spec Terms table (no online research); *šibka spirala* and *obroč* are descriptive words chosen by the content worker. Handler-unreviewed |
| lastna vrednost; lastni vektor; lastna smer; karakteristični polinom; diskriminanta; strig; vrtež za 90° | eigenvalue; eigenvector; eigen-direction (the line through the origin spanned by an eigenvector); characteristic polynomial; discriminant (\(\Delta=\tau^2-4\delta\)); shear; quarter turn (L3, linear-map eigen mode). *Lastna vrednost* and *lastni vektor* are the standard Slovenian school and university terms (*lastna* = proper/own); *lastna smer* is the descriptive phrase for the line, used where the lesson speaks of directions. *Pritegni v k lastni smeri* (snap v to the eigen-direction) names the snap control. Handler-unreviewed |
| singularna vrednost; singularna smer; simetrični del; kvadratna forma | singular value; singular direction (a right singular direction \(v_i\) in the domain, a left one \(u_i\) in the image); symmetric part (\(S=(A+A^T)/2\)); quadratic form (\(x^TSx\)) (L4, linear-map ellipse mode). *Singularna vrednost* is the standard term for \(\sigma_i\); *singularna smer* follows the eigen-direction wording (the line, not the vector); *simetrični del* and *kvadratna forma* are the usual algebra-course terms. The not-drawn statuses say *stožnica je opisana, ni narisana* (hyperbola, parallel lines, no real points). Handler-unreviewed |
| sled (matrike); jedro (matrike); skalarni produkt; singularni razcep; spektralni izrek; stožnica | trace (\(\tau=a_{11}+a_{22}\)); kernel (the vectors mapped to zero); dot product; singular value decomposition; spectral theorem (the eigenvectors of a symmetric matrix are perpendicular); conic (L3 and L4 chapter sections of *Linearne preslikave ravnine*). All are the standard Slovenian linear-algebra terms (the FMF course *Algebra 1* names the last two theorems); *strig* (shear) and *vrtež* follow the lesson wording. Handler-unreviewed |
| potenčna metoda; iterat; dominantna lastna vrednost; ustalitev smeri; raztegnitev; razmerje napake | power method; iterate (the \(k\)th term of \(A^kv_0\), glossed on first use); dominant eigenvalue (strictly largest in absolute value); settling of the direction (angle to the dominant direction below \(1^\circ\), a stated tolerance); stretch (\(|A^kv_0|/|A^{k-1}v_0|\)); error ratio (L6, linear-map iterate mode). *Potenčna metoda*, *dominantna lastna vrednost* and *iterat* are the standard numerical-mathematics terms of the task 11 table; *ustalitev*, *raztegnitev* and *razmerje napake* are plain words chosen by the content worker. Handler-unreviewed |
| kompozitum (preslikav); sestavljanje preslikav; vzporedni premik; središče (vrtenja) | composition of maps; composing maps (the mode name); translation; pivot \(c\) of \(T(P)=c+M(P-c)+b\) (linear-map composition mode, L5). *Kompozitum* is the standard term of the FMF algebra and analysis courses for \(g\circ f\); *sestavljanje* is the plain verb noun for the mode. Translation is *vzporedni premik* as in the L1/L2 row above, never bare *premik* (which in *togi premik* means a rigid motion). *Središče* names the pivot; *središče vrtenja* only where the map is a rotation. Handler-reviewed (handler 18, after a Sonnet review flagged bare *premik*) |
| ravnina sled–determinanta; trikotnik stabilnosti; pogoji Juryja in Schur–Cohna; tok | trace–determinant plane (the point \((	au,\delta)\)); stability triangle (\(\delta<1\), \(|	au|<1+\delta\), the region where every iterate tends to \(0\)); the Jury and Schur–Cohn conditions (cited, not proved); flow (\(\dot x=Ax\), as in phase portraits) (L7, linear-map trace–determinant mode). The first is as in the phase-portraits F0 decision, the second is transparent; *tok* is the word used in the phase-portraits chapter. Handler-unreviewed |
| ravninski presek; osni presek (piramide); normala ravnine; odmik ravnine; spodnji del telesa; podobna lika | plane section; axial section (of a pyramid); normal of a plane; offset of a plane; lower part of the solid; similar shapes (SV1, SV2, chapter *Telesa in prostornine* / *Solids and volumes*). *Osni presek* (the plane through the apex and the centre of the base) is the school term for the section of a cone or a cylinder by a plane through the axis, here extended to the pyramid. The others are plain words chosen by the content worker, handler-unreviewed |
| Cavalierijevo pravilo; poševno telo; strižba; rezina; plošča (sklad plošč); disk; vsota diskov | Cavalieri principle; slanted (oblique) solid; shear; slice; slab (stack of slabs); disc; disc sum (SV3, SV4, chapter *Telesa in prostornine* / *Solids and volumes*). *Cavalierijevo pravilo* is the wording of §4.7 of the matura catalogue. *Strižba* is the shear slider and the shear of a solid parallel to its base (the term table row for linear maps has *strig* for the matrix); *rezina* is the section at one height, *plošča* one layer of the stack, *disk* one layer of the cone sum. Handler-unreviewed.|
| vrtenina; os vrtenja; prostornina vrtenine; obroč (disk z luknjo); vsota diskov (SV5, chapter *Telesa in prostornine* / *Solids and volumes*) | solid of revolution; axis of revolution; volume of the solid of revolution; washer (a disc with a hole, for rotation about the y axis); disc sum. *Vrtenina* is the school term for the solid made by rotating a region about an axis; *obroč* names the washer in the revolve readouts. The mesh volume is labelled as the mesh volume. Handler-unreviewed |
| tangentna in normalna os; krivinska krožnica (v točki poti); polmer 1/\|κ\| | tangent and normal axes; osculating circle; radius 1/\|κ\| (KN5 kinematics graph; the circle name is the one of the curvature lesson, key `curvature_circle_title`). Handler-unreviewed |
| SSS (tri stranice); SKS (dve stranici in kot med njima); KSK (stranica in kota ob njej); SSK (dve stranici in kot nasproti ene od njiju); dvoumni primer; višina (h) (iz oglišča (C)); Reševanje trikotnika | SSS (three sides); SAS (two sides and the included angle); ASA (a side and the two angles at its ends); SSA (two sides and an angle opposite one of them); the ambiguous case; the height (h) (from the vertex (C)); Solve a triangle (TR5, trigonometry chapter and the mode of the triangle solver). Slovenian school abbreviations for the congruence-type data (SSS, SKS, KSK, SSK); *dvoumni primer* is the school name for the ambiguous SSA case. Handler-unreviewed |
| približna največja napaka (daljic, rekonstrukcije); vzorca pri 2f = fs; navidezna amplituda; ton skozi pike (natančna rekonstrukcija) | approximate largest error (of the segments, of the reconstruction); samples at 2f = fs; apparent amplitude; the tone through the dots (exact reconstruction) (WV4/WV5 waves sampling graph, keys `waves_graph_r_*`, `waves_graph_cap_alias_exact`; handler-unreviewed) |
| vzorčenje; frekvenca vzorčenja; navidezna frekvenca; Nyquistova frekvenca; čisti ton; rekonstrukcija | sampling; sampling rate; apparent frequency (alias); Nyquist frequency; pure tone; reconstruction (WV4 and WV5, chapter sections `aliasing` and `nyquist` of the chapter `waves`). *Navidezna frekvenca* is the term of the lessons and the graph for the alias (f_a); *čisti ton* is the single cosine (Acos(2pi ft+arphi)); handler-unreviewed |
| razreži kocko na tri piramide; piramida; skupni vrh | cut the cube into three pyramids; pyramid; common apex (SV4, solids graph switch `solids_graph_pyramids`, readout rows `solids_graph_row_pyramid`). *Piramida* is already the term of the solid names (*Štiristrana piramida*) and of the spec; *skupni vrh* is the plain wording for the shared corner (1, 1, 1); handler-unreviewed |

Playground terms: reasoning in the [drawing playground spec](specs/bezier-drawing-playground.md#terms).

Complex-map terms: sources and reasoning are in the [complex maps term table](tasks/complex-maps/README.md); *krožnica* (circle) versus *krog* (disc) follows the rest of the app.

Triangle-geometry terms: sources and reasoning are in the [triangle geometry term table](tasks/triangle-geometry/README.md#slovenian-terms-f0-decision).

Patch terms: sources and reasoning are in the [Bézier patches spec](specs/bezier-patches.md#localization).

Pucks terms: the board's parameter pucks are *krmilniki* (the grip is "Premakni krmilnike"), a transparent standard word for a control; the app's catalog had no earlier name for them, and no source uses a competing term (2026-11-24).

Board card names (task 10, 2026-11-29): the cards of the board workspace are *Odčitki* (Readouts, `function_readouts`), *Legenda* (Legend, `function_legend`) and *Orodja* (Tools, `tools`), all already in the catalog from earlier graphs; no new term was coined for them.

Projective conic terms (*dvorazmerje*, *harmonična četverka*, *točka v neskončnosti*, *središčna projekcija*, and later *pol in polara*, *šop premic*): sources and reasoning are in the [projective conics term table](tasks/projective-conics/README.md#slovenian-terms-f0-decision).

The owner approved the existing Slovenian terminology and English wording on 2026-10-24. Separate owner language sign-off is no longer a standing gate; see the [release policy](guardrails.md#release-policy--owner-decision-2026-10-24). Keep catalog counterparts and mathematical meaning consistent, and fix concrete wording issues when identified. Existing spelling/capitalization variants may be refined through ordinary changes.

## Choosing new terms

When a change needs a Slovenian term that the table lacks, the agent settles it. The owner delegated this on 2026-10-26. Owner choices already recorded in the table, or in a spec's owner decisions, stand unless the owner reopens them.

1. **Reuse.** Search `src/localization/sl.ts` and `src/learning/content/` for the concept and its neighbours. Match existing spelling and word families, for example *Bézierjev-* rather than *Bézierov-*, and *kontrolni poligon* → *kontrolna mreža*.
2. **Research.** Look for established usage. Prefer University of Ljubljana mathematics teaching: FMF/FRI course pages and syllabi, and theses in the RUL repository (repozitorij.uni-lj.si). Then try Slovenian textbooks, and after that general sources (sl.wikipedia, Termania). Note what each source actually shows.
3. **Decide.** Prefer the term used in UL mathematics teaching. When sources conflict or are absent, choose the most transparent standard mathematical wording, and give the English term as a gloss on first mention in prose.
4. **Record.** In the same change, add the term to the table above. Put its sources and reasoning in the feature's spec, or in the commit message for a one-off term.

Done when every new Slovenian term in the change is in the table with a recorded basis.

See [verification evidence and remaining checks](reviews/localization.md).

Type errors come from `npx tsc --noEmit`; the Vite build does not type-check. Do not weaken the message types or disable type checking to accommodate diagnostics.
