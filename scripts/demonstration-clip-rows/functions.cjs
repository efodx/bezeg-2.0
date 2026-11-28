'use strict';
module.exports = [
    {
        id: 'function-transformation',
        motion: 'parameter-sweep',
        control: {kind: 'number', label: 'Vodoravni premik c', step: 0.1},
        // The poster scene has c = 3 (the capture reads it). The quote compares the shift's direction with the sign in x-c, so c runs from 3 through 0 to -1 and back, inside the camera (x from -6 to 12).
        path: [3, 1, -1, 1, 3],
        lessonQuote: 'Primerjaj smer prenosa s predznakom v \\(x-c\\).',
        discreteReason: null,
    },
    {
        id: 'function-inverse',
        motion: 'parameter-sweep',
        control: {kind: 'number', label: 'Abscisa točke P x0', step: 0.1},
        // The poster scene is x^2 on x>=0 with P=(2,4). The field moves P along the parabola (the lesson's P drag); x0 stays inside 0..2.8 and off 0, where the mirrored tangent has no slope.
        path: [2, 0.2, 2, 2.7, 2],
        lessonQuote: 'Povleci \\(P\\), zamenjaj omejitev, premakni osnovo in vsakič preveri, da sta koordinati zrcalne točke zamenjani in da je zmnožek smernih koeficientov \\(1\\).',
        discreteReason: null,
    },
    {
        id: 'polynomial-zeros',
        motion: 'parameter-sweep',
        control: {kind: 'number', label: 'Ničla 1: položaj x', step: 0.1},
        // The poster scene is (x+2)(x-1)^2. The simple zero -2 goes left to -3.5, back, right to -0.5 (below the double zero 1, so no merge) and back; zeros lie on a 0.1 grid.
        path: [-2, -3.5, -2, -0.5, -2],
        lessonQuote: 'Povleci enojno ničlo in preveri, da graf vedno seka os \\(x\\) v njej.',
        discreteReason: null,
    },
    {
        id: 'conic-focal',
        motion: 'parameter-sweep',
        control: {kind: 'slider', label: 'Ekscentričnost ϵ', step: 0.05},
        // The poster scene is the ellipse with eps=0.8, l=1.8. eps goes across 1 to 1.6 (hyperbola) and back, then down to 0.5 and back (the directrix stays at x 7.6 or less, inside the poster frame).
        path: [0.8, 1.6, 0.8, 0.5, 0.8],
        lessonQuote: 'S krmilnikom Ekscentričnost pelji \\(\\varepsilon\\) čez \\(1\\) in opazuj, kaj se zgodi z drugim goriščem in z vejami krivulje.',
        discreteReason: null,
        // Spec decision "conic-focal keeps the lesson's crossing of eps = 1" (handler 5).
        offCamera: {points: ['$$F_2$$', '$$P$$'], reason: 'As eps approaches 1 the second focus runs off to infinity and returns from the other side, and P, held at its polar angle phi, runs off with the branch where 1 + eps cos(phi) nears 0; that crossing is what the lesson teaches.'},
    },
    {
        id: 'rational-function',
        motion: 'parameter-sweep',
        control: {kind: 'number', label: 'Števec: Ničla 2: položaj x', step: 0.1},
        // The poster scene is (x^2-1)/(x-2) with numerator zeros -1 and 1. Numerator zero 2 (at 1) goes past the pole 2 to 4 and back, so the hole appears at the pole and disappears; it never meets zero 1 (-1), so nothing merges.
        path: [1, 4, 1],
        lessonQuote: 'Povleci ničle števca in imenovalca, jih vpiši kot števila in vsakič preveri: ničla okrajšanega števca je ničla funkcije, ničla okrajšanega imenovalca je pol, skupna ničla je luknja, stopnji pa določita asimptoto.',
        discreteReason: null,
        offCamera: {points: ['rational-probe'], reason: 'The remainder probe at x = 10 lies on the curve above the view already in the poster; it marks the gap to the asymptote far out and is not part of the zero move.'},
    },
    {
        id: 'geometric-series',
        motion: 'parameter-sweep',
        control: {kind: 'slider', label: 'Količnik q', step: 0.05},
        // The poster scene is a=1, q=0.5, one term. q goes to -0.8 and back, so the limit line a/(1-q) moves from 2 to 0.56 and back inside the camera while the bar a stays. The board draws bars and the limit line as segments; the unresponsive-board check reads segment endpoints (handler 9).
        path: [0.5, -0.8, 0.5],
        lessonQuote: 'Količnik in odstopanje spreminjaš s krmilnikoma Količnik in Odstopanje na grafu, \\(a\\) in \\(n\\) pa s poljema Prvi člen a in Prikazani členi n; stolpcev je največ \\(50\\).',
        discreteReason: null,
        // A MathJax typeset after each frame crashes the page at about frame 33 ("Target crashed" in the preflight), as for the other lightSettle rows.
        lightSettle: true,
    },
];
