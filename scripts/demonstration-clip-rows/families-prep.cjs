'use strict';
// Families-prep Demonstrations (F5 batch 1). Each poster is the opening scene of the lesson that gives the quote; the motion is one control of the route, out and back.
module.exports = [
    {
        id: 'unit-circle',
        motion: 'parameter-sweep',
        control: {kind: 'slider', label: 'Kot θ', step: 0.5},
        lightSettle: true,
        // The poster scene is the angle 0 of the radian lesson. The angle goes round to 270 degrees (three quadrants) and back.
        path: [0, 135, 270, 135, 0],
        lessonQuote: 'Nastavi kot z drsnikom ali ga povleci po krožnici',
        discreteReason: null,
    },
    {
        id: 'circle-construction',
        motion: 'discrete-exact-steps',
        control: {kind: 'number-field', label: 'P, x', step: -1},
        // The poster scene is the tangents mode with the circle of radius 5 at the origin and P = (13, 0). The point P has no name on the board, so the row moves its abscissa field:
        // P goes 13, 11, 9, 7, 5 (on the circle) and 3 (inside, no tangent), then back to 13, which is the lesson's drag of P across the circle.
        path: [0, 2, 4, 6, 8, 10, 0],
        lessonQuote: 'Povleci točko \\(P\\) čez krožnico in napovej, koliko tangent gre skozi njo',
        discreteReason: 'The abscissa field of P holds whole numbers (a typed 12.8 reads back 13) and P has no name on the board to drag, so each checkpoint types the next whole abscissa.',
    },
    {
        id: 'recursion-growth',
        motion: 'discrete-exact-steps',
        control: {kind: 'number-field', label: 'Razlika d', step: 1},
        // The poster scene is the arithmetic sequence a1 = 3, d = 2 (six bars). The difference rises to 6 in whole steps and returns to 2; the window holds a6 up to 33.
        path: [0, 1, 2, 3, 4, 2, 0],
        lessonQuote: 'Nastavi aritmetično zaporedje s prvim členom \\(3\\) in razliko \\(2\\), napovej deseti člen in vsoto prvih desetih členov ter ju primerjaj z odčitkom.',
        discreteReason: 'The common difference is a whole number (the slider steps by 1 from -20 to 20), so a sweep from 2 to 6 has only five distinct bar pictures; each checkpoint types the next whole value.',
    },
    {
        id: 'logistic-map',
        motion: 'parameter-sweep',
        control: {kind: 'slider', label: 'Parameter r', step: 0.01},
        // The poster scene is r = 2.9. The lesson raises r to 3 and 3.1; the sweep goes to 3.1 and back (a wider path moves the caption text over a quarter of the frame).
        path: [2.9, 3, 3.1, 3, 2.9],
        lessonQuote: 'Nato povečaj \\(r\\) na \\(3\\), \\(3{,}1\\) in \\(3{,}5\\)',
        discreteReason: null,
    },
    {
        id: 'lattice-paths',
        motion: 'discrete-exact-steps',
        control: {kind: 'number-field', label: 'Izbrana pot (številka)', step: 1},
        // The poster scene is the target (2, 2) with route 1 selected; the six routes are shown one after the other.
        path: [0, 1, 2, 3, 4, 5, 0],
        lessonQuote: 'nato povleci cilj in preveri, da je število poti simetrično',
        discreteReason: 'The selected route is a whole number from 1 to 6 (six routes to the target), so a sweep has only six distinct pictures; each checkpoint types the next route number.',
    },
    {
        id: 'waves',
        motion: 'parameter-sweep',
        // The waves graph keeps its inspector Slider (its board conversion was dropped), so the row drives the Orodja field by its label.
        control: {kind: 'slider', label: 'Faza 2. vala v stopinjah', step: 5},
        // The poster scene has two equal waves of amplitude 1 at 3 Hz, the second with the phase 120. The phase goes to 0 (in phase) and to 180 (opposite phase), the lesson's range, and back.
        path: [120, 0, 120, 180, 120],
        lessonQuote: 'Nastavi dva vala z enakima amplitudama in frekvencama ter spreminjaj fazo drugega vala',
        discreteReason: null,
    },
    {
        id: 'counting-tree',
        motion: 'discrete-exact-steps',
        control: {kind: 'number-field', label: 'Predmeti n', step: 1},
        // The poster scene is the tree of the ordered choices of k = 2 out of n = 3. The number of objects n goes up to 5 and back, so the tree grows from 6 to 20 leaves.
        path: [0, 1, 2, 1, 0],
        lessonQuote: 'Spreminjaj \\(n\\) in \\(k\\) ter stikali za vrstni red in ponavljanje',
        discreteReason: 'The number of objects n is a whole count in a count setter with plus and minus buttons, so a sweep has only the values 3, 4 and 5; each checkpoint types the next whole n.',
    },
    {
        id: 'linear-program',
        motion: 'parameter-sweep',
        control: {kind: 'slider', label: 'Vrednost k', step: 1},
        // The poster scene is the default region. The line of the objective slides to the largest value of k (the optimum vertex) and back.
        path: [9, 15, 9, -1, 9],
        lessonQuote: 'Premakni premico cilja, dokler je ne ujameš v enem samem oglišču',
        discreteReason: null,
    },
    {
        id: 'triangle-solver',
        motion: 'discrete-exact-steps',
        control: {kind: 'number-field', label: 'C, x', step: 1},
        // The poster scene is the default triangle A = (0, 0), B = (7, 0), C = (2, 4). The abscissa of C goes 2, 3, 4, 5 and 6, then back to 2; the triangle stays non-degenerate.
        path: [0, 1, 2, 3, 4, 0],
        lessonQuote: 'Premikaj oglišča trikotnika in opazuj tri razmerja stranice in sinusa nasprotnega kota',
        discreteReason: 'The model holds exact integer grid coordinates (trigModel.ts:85 rejects any other vertex), so a sub-integer drag state does not exist; each checkpoint types the next whole abscissa of C.',
    },
    {
        id: 'line-geometry',
        motion: 'discrete-exact-steps',
        control: {kind: 'number-field', label: 'Q, x', step: 1},
        // The poster scene is the default line through P = (-2, 1) and Q = (4, 4). The abscissa of Q goes 4, 5, 6, 7 and 8, then back to 4, so the line visibly turns about P.
        path: [0, 1, 2, 3, 4, 0],
        lessonQuote: 'Povleci točki \\(P\\) in \\(Q\\) ali vpiši njuni koordinati',
        discreteReason: 'The model holds exact integer grid coordinates (lineGeometryModel.ts:133 builds rationals from whole numbers), so a sub-integer drag state does not exist; each checkpoint types the next whole abscissa of Q.',
    },
    {
        id: 'mechanics-descent',
        motion: 'parameter-sweep',
        control: {kind: 'slider', label: 'Čas t', step: 0.01},
        // The poster scene is the race with the beads at A. The time goes to the end of the run (1.19 s) and back, so the three beads slide down their tracks and return.
        path: [0, 0.6, 1.19, 0.6, 0],
        lessonQuote: 'nato premakni čas in preveri napoved',
        // Repeated MathJax typesetting of this page crashes the renderer after about 32 frames, so the per-frame wait skips it.
        lightSettle: true,
        discreteReason: null,
    },
    {
        id: 'curve-kinematics',
        motion: 'parameter-sweep',
        control: {kind: 'slider', label: 'Čas t', step: 0.01},
        // The poster scene is the cycloid with the moving point at its start. The time goes to the end of the run (6.28 s) and back, so the point travels the whole arch and returns.
        path: [0, 3.14, 6.28, 3.14, 0],
        lessonQuote: 'Premikaj čas po cikloidi in pri vsakem času napovej smer hitrosti',
        // Repeated MathJax typesetting crashed the renderer ("Target crashed") near frame 30, so the per-frame wait skips it.
        lightSettle: true,
        discreteReason: null,
    },
    {
        id: 'prob-simulation',
        motion: 'discrete-exact-steps',
        control: {kind: 'number-field', label: 'Število kroglic', step: -9},
        // The poster scene is the board of 10 rows with 100 balls dropped (the lesson's last count). The count goes down to 55 and to 10 balls, then back to 100 (each press removes 9 balls). It stops at 10: with 1 ball the one full-height bar leaves the frame and crosses the title text.
        path: [0, 5, 10, 5, 0],
        lessonQuote: 'Pri desetih vrstah klinov spusti eno kroglico, nato deset in sto',
        discreteReason: 'The number of balls is a whole count typed into a field with no slider, so each checkpoint types the next count (100, 55, 10).',
    },
    {
        id: 'isometries',
        motion: 'discrete-exact-steps',
        control: {kind: 'number-field', label: 'Q2, y', step: 1},
        // The poster scene is the default mirrors mode: the second mirror goes through the origin and Q2 = (2, 1). The ordinate of Q2 goes 1, 2, 3, then back to 1, so the second mirror turns and the composite motion changes.
        path: [0, 1, 2, 1, 0],
        lessonQuote: 'V načinu zrcal premikaj točke obeh zrcal in opazuj sestavljeno gibanje',
        discreteReason: 'A handle of a mirror snaps to the integer grid (IsometryGraph.tsx:692, snapCoordinateInput), so a sub-integer drag state does not exist; each checkpoint types the next whole ordinate of Q2.',
    },
    {
        id: 'phase-portrait',
        motion: 'parameter-sweep',
        control: {kind: 'slider', label: 'Čas t', step: 0.02},
        // Fallback control of the triage (the seed handle drag snaps to integers and the matrix handles are unnamed): the playback time runs along the seed trajectory and back.
        path: [0, 3, 6, 3, 0],
        lessonQuote: 'Premakni začetno točko in poglej, katere trajektorije ostanejo na premici',
        discreteReason: null,
    },
    {
        id: 'solids',
        motion: 'parameter-sweep',
        control: {kind: 'slider', label: 'Odmik ravnine', step: 0.25},
        // A surface scene: the clip holds the poster camera (sweepSurface). The poster cuts the cube by z = 1/2 written as 4z = d with d = 2 (recipe): the slider step is 1/4, so d moves the plane in z steps of 1/16, where normal (0, 0, 1) would give four distinct frames. The plane rises to the top face (d = 4), falls to d = 1/4 and returns. At d <= 0 the lower part is empty and the graph publishes no surface framing, so the path stays above 0.
        path: [2, 4, 0.25, 2],
        lessonQuote: 'Nastavi normalo \\((0,0,1)\\) in premikaj odmik',
        discreteReason: null,
        // A MathJax typeset after each of the 96 frames crashes the page at about frame 34 ("Target crashed"), as for the other lightSettle rows.
        lightSettle: true,
    },
    {
        id: 'recursion-cobweb',
        motion: 'parameter-sweep',
        control: {kind: 'slider', label: 'Naklon m', step: 0.05},
        // The poster scene is m = 0,5, c = 1, x0 = 0 with eight steps of the web drawn (staircase into x* = 2). The slope goes to -0,8 (the web turns into a spiral) and back.
        path: [0.5, -0.8, 0.5],
        lessonQuote: 'Spreminjaj naklon \\(m\\) in opazuj, kdaj se iterati približujejo negibni točki in kdaj se oddaljujejo',
        discreteReason: null,
    },
    {
        id: 'contour-map',
        motion: 'parameter-sweep',
        control: {kind: 'slider', label: 'Vrednost c', step: 0.125},
        // The poster scene is the bowl x^2 + y^2 with three level sets from c = 0,375 (a start off the tick numbers, so the poster keeps them clear). The level goes to 2,375 (the family of circles grows) and back. Quote: levelSetsChapter.ts:46 (the surface section's investigation prompt).
        path: [0.375, 2.375, 0.375],
        lessonQuote: 'Spreminjaj vrednost \\(c\\) in opazuj, kako se nivojnica premakne',
        discreteReason: null,
        lightSettle: true,
    },
    {
        id: 'complex-power',
        motion: 'discrete-exact-steps',
        control: {kind: 'number-field', label: 'Eksponent n', step: -1},
        // The poster scene is z = 0,9 + 0,4i (modulus 0,985, so every power stays near the unit circle and in view) with n = 8. The exponent goes 8, 6, 4, 1, then back up, so the powers vanish and reappear one after another. Quote: complexMapsChapter.ts:66 (the powers section's investigation prompt).
        path: [0, 2, 4, 7, 4, 2, 0],
        lessonQuote: 'spreminjaj eksponent \\(n\\)',
        discreteReason: 'The exponent is a whole count in a stepper field with no slider, so each checkpoint types the next exponent (8, 6, 4, 1).',
    },
    {
        id: 'complex-euler',
        motion: 'parameter-sweep',
        control: {kind: 'slider', label: 'Kot θ', step: 1},
        // The poster scene is the default theta = 30 degrees with the velocity arrow. The angle runs to 360 (the point goes once round the unit circle, 330 degrees past the poster) and back.
        path: [30, 360, 30],
        lessonQuote: 'Spreminjaj kot \\(\\theta\\) in kotno hitrost \\(\\omega\\)',
        discreteReason: null,
        // A MathJax typeset after each frame crashes the page at about frame 33 ("Target crashed" in the preflight), as for the other lightSettle rows.
        lightSettle: true,
    },
];
