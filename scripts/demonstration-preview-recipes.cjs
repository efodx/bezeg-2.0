// Capture-only choreography. Labels are the shipped Slovenian controls, never React/graph internals.
const assert = require('node:assert/strict');
const {waitForSurfaceViewDrawn} = require('./surface-view-evidence.cjs');
const {numberFieldLocator} = require('./number-field-locator.cjs');
const {puckControl, revealInTools} = require('./puck-control.cjs');
const button = (label, count = 1) => ({kind: 'button', label, count});
const toggle = (label, value = true) => ({kind: 'toggle', label, value});
const field = (label, value, kind = 'range', index = 0) => ({kind, label, value, index});
// A range slider found by a stable graph-scoped selector (a `data-control` wrapper) instead of its visible label, so a relabelling cannot break the capture; `name` only words the failure messages.
const sliderBy = (selector, name, value) => ({kind: 'range', selector, label: name, value, index: 0});
const polygon = toggle('Kontrolni poligon');
const targets = {
    bernstein: ['Four cubic Bernstein functions over the unit interval', [field('Stopnja n', 3, 'number')], [-0.12, 1.12, 1.12, -0.12]],
    'complex-multiplication': ['The unchanged multiplication by i, product and arguments revealed', [toggle('Zmnožek'), toggle('Loki')], [-2, 2.3, 2, -1.6]],
    bezier: ['Asymmetric original cubic with its control polygon', [polygon], [-5, 3.4, 4, -4.4]],
    decasteljau: ['Separated interpolation levels at the original interior parameter', [toggle('Celotna krivulja'), polygon]],
    'decasteljau-alternative': ['Component curves and interpolation at t=0.5', []],
    affine: ['Original curve and polygon; supported rotations are shown in motion', [polygon], [-4.2, 3.8, 4.2, -3.8]],
    subdivision: ['Pre-Subdivide construction at the split parameter, with both coloured portions and supporting polygon', [polygon]],
    'repeated-subdivision': ['The curve after the first Subdiviziraj: two halves in alternating colours with their polygons, before further exact refinement', [button('Subdiviziraj')], [-5, 4.5, 4.5, -4]],
    extrapolation: ['Polynomial curve extended to t=1.3: the original arc and the blue extension beyond t=1, with its control polygon', [field('Ekstrapolacija t', 1.3), polygon], [-5, 4.5, 4.5, -6.4]],
    elevation: ['Original cubic polygon; exact one-degree elevation is shown in motion', [toggle('Pokaži nove točke na kontrolnem poligonu', false), polygon], [-5, 4.3, 5, -3.5]],
    reduction: ['Default elevated quadratic with its reduced curve (dashed blue) over the cubic and the own polygon of the reduced curve, without the status sentences', []],
    'arc-length-param': ['Default cubic with equal-t and equal-arc points on the curve', []],
    'bezier-clipping': ['Default crossing pair of quadratic Bezier curves after four clips: the fat line around the clipping curve, the kept ranges thick and the discarded ranges faded; hulls and control polygons off, as in the lesson', [toggle('Kontrolni poligoni', false), toggle('Konveksna ovojnica', false), button('Naslednji korak', 4)], [-2.58, 4.3, 6.58, -1.3]],
    rational: ['Unselected rational curve at w₁=2, with four fixed controls and the supporting polygon', [polygon, button('Krivulja1'), toggle('Uteži'), field('Vrednost uteži', 2, 'number'), button('Prekliči izbiro')], [-6.6, 2.8, 6.6, -5.2]],
    'rational-decasteljau': ['Weighted interpolation levels and R(t) at t=0.5', [field('Parameter t', 0.5)]],
    'rational-elevation': ['Original rational cubic with weights; exact one-degree elevation is shown in motion', [polygon, button('Krivulja1'), toggle('Uteži'), button('Prekliči izbiro')], [-5, 4.3, 5, -3.5]],
    'rational-extrapolation': ['Rational curve at the interval boundary t=1, with its control polygon and weights', [field('Ekstrapolacija t', 1), polygon, button('Krivulja1'), toggle('Uteži'), button('Prekliči izbiro')], [-5, 4.5, 4.5, -4]],
    'rational-subdivision': ['Original rational curve at t=0.5 with supporting polygons and weights before one exact Subdiviziraj action', [field('Parameter reza t', 0.5), polygon, button('Krivulja1'), toggle('Uteži'), button('Prekliči izbiro')], [-6.6, 2.8, 6.6, -5.2]],
    farin: ['Original unequal weights divide the control edges at Farin points', [polygon, toggle('Farinove točke', false), toggle('Farinove točke'), toggle('Uteži')], [-7.1, 3.3, 7.1, -5.2]],
    circle: ['Complete three-arc circle with supporting polygons', [polygon, {...polygon,index:1}, {...polygon,index:2}]],
    'spline-cn': ['Original spline and supporting join polygons', [polygon]],
    'spline-c1': ['Central join, midpoint construction and supporting polygon', [polygon], [-4.6, 4.2, 4.6, -4.2]],
    'spline-c2': ['Central C2 join, computed construction points and adjacent supporting polygon', [polygon], [-5.1, 3, 5.2, -3.8]],
    'spline-g1': ['Non-neutral continuity parameter and shared tangent direction', [polygon, field('Parameter b 1', 0.65)], [-6.5, 4, 5.5, -5]],
    'spline-g1-symmetric': ['All three joins use non-midpoint parameters and unequal join legs', [polygon, field('Parameter b 1', 0.2), field('Parameter b 2', 0.2), field('Parameter b 3', 0.2)]],
    'ph-cubic': ['Original PH curve with three moderate offsets', [toggle('Odmiki krivulje'), button('Povečaj število', 2), field('Razdalja odmika d', 0.35)]],
    'ph-quintic': ['Original PH curve with three useful cusp-free offsets', [toggle('Odmiki krivulje'), button('Povečaj število', 2), field('Razdalja odmika d', 0.15)]],
    'spline-parameterization': ['Original interpolation points and modest sampling count', [field('Parameter α', 0.7), field('Število točk', 12, 'number')]],
    'weighted-parameterization': ['Non-neutral alpha exposes uneven sample density', [field('Parameter α', 0.25)]],
    'uniform-parameterization': ['Weighted parameterization checkpoint with ten interior markers; the clip compares this with uniform arc-length spacing', [field('Izberi parametrizacijo', 'alpha', 'select'), field('Število točk', 10, 'number')]],
    'curve-parametric': ['Default cycloid with its generating circle, velocity vector and tangent at the opening parameter', []],
    'curve-curvature': ['Default parabola y = x² with the osculating circle, its centre and the arrows T and N at the opening parameter, framed so the circle stays inside up to t = 0.65', [], [-2.2, 1.65, 2.2, -1.05]],
    'curve-comb': ['Default quadratic C1 spline with the curvature comb switched on, showing the jump of the comb at the joins', [field('Krivulja', 'c1', 'select'), toggle('Glavnik')], [-8, 4.9, 8, -4.9]],
    'curve-evolute': ['Default parabola with the whole evolute, its cusp and the normal at t = 0.8, where the labels E, N and T are apart', [field('Parameter t', 0.8)], [-5.2, 5, 5.2, -1.2]],
    'curve-offset': ['Default parabola with the sampled offset at d = -1 and its two cusps marked', [field('Razdalja d', '-1'), toggle('Osti vzporednice')]],
    // The board frames each motion by itself (the path box, a margin of one arrow and the caption room), so the recipe sets no window and the four lesson scenes keep their own.
    'curve-kinematics': ['Default cycloid with the moving point, the path, the thick travelled part and both arrows, framed by the board for the motion', []],
    // The sum view of the graph's own frame (the phasor panel at the left, the 1 s plot and the caption room above): x from -0.66 to 1.06, y from -1.375 to 2.53 for amplitudes up to 1. The three lesson cards
    // take their own windows in the capture script (the caption rows cover the top of a card). A window keeps the unequal x and y scales of the board.
    'waves': ['Sum of two equal 3 Hz waves (amplitude 1 each) with a phase difference of 120 degrees, the three waves, the time cursor and the phasor picture', [field('Amplituda 2. vala', 1)], [-0.66, 2.53, 1.06, -1.375]],
    // The default race spans x 0 to 3.25 and y 0 to -2.3 (the arc's lowest point, its caption under it). The readout column fills the left 35% and top half of the poster, so the window (padded by a sixth on each side) puts the tracks right of and below it, about 82 px per unit with A at about (285, 182).
    'mechanics-descent': ['Default race of three beads at A on a line, a circular arc and a cycloid to the end B, shifted right and down of the readout column', [], [-2.38, 1.6, 4.2, -2.43]],
    // The simulation graph frames its own scene (the frame of the mode, the caption rows above the plot); the recipe sets no window. The lesson cards open on the Galton board with one ball and the coin frequency with ten tosses.
    // The growth graph frames its own panel (the bars with their captions, or the years with the legend lines); the recipe sets no window and the lesson scenes keep their own. The lesson cards open on the arithmetic bars and the one-year interest.
    // The linear-program graph frames its own scene (the feasible region, its vertices and the objective handle below the legend band); the recipe sets a window that puts the vertices under the reserved legend band of the 360 x 220 poster board (the capture pads it by a sixth on each side, so the board shows x -4.5 to 13.5 and y -1 to 10 at 20 px per unit, y = 4 at 120 px). The lesson card opens on the default region.
    'linear-program': ['Default feasible region x + 2y <= 8, 3x + y <= 9 with its vertices, the objective direction handle, the dashed line at k = 9, the optimum line and the walk, with the vertices below the reserved legend band', [], [-2.25, 8.625, 11.25, 0.375]],
    // The contour-map graph frames its own scene (the contour board beside the surface panel, the legend rows at the top left); the recipe sets no window. The LS1 and LS2 cards open on the bowl at c = 1 with the probe at (0,6; 0,8); the card is the contour board, the surface view is a separate panel.
    'contour-map': ['Default bowl x^2 + y^2 with three level sets from c = 0.375 (radii 0.61, 1.17, 1.54, clear of the tick numbers) and the probe at (0.6, 0.8), level-sets mode, contour board only', [field('Vrednost c', 0.375, 'number'), field('Število nivojnic', 3, 'number'), {kind: 'touch-board'}], [-4.58, 2.8, 4.58, -2.8]],
    'recursion-growth': ['Arithmetic sequence a1 = 3, d = 2 as the six bars of the lesson card with the marked term and the caption rows; the window leaves room for a6 up to 33', [field('Število členov n', 6, 'number')], [-0.7, 36, 7.2, -4]],
    'recursion-cobweb': ['Cobweb board at its default: the line y = 0.5 x + 1, the diagonal, the start handle and the fixed point with eight steps of the web drawn; the window is close on the web around x* = 2 (the web is a few units wide)', [button('Naslednji korak', 8)], [-2.5, 3.2, 4.5, -1.5]],
    'prob-simulation': ['Default Galton board of 10 rows with p = 1/2, seed 42 and 100 balls dropped: the pegs, the bars of the binomial law and the heap', [field('Število kroglic', 100, 'number')], [-1.6, 0.42, 11.6, -0.4]],
    'curve-envelope': ['Default curve with sixteen de Casteljau lines enveloping the curve, the highlighted line and its touching point at t = 0.5', [], [-0.203, 0.93, 1.203, 0.07]],
    'interp-lagrange': ['Default interpolation points (ochre) with the Lagrange polynomial through them (moss, solid), without board text', []],
    'interp-runge': ['Default Runge function with equispaced interpolation nodes and the polynomial through them', [], [-1.8, 2.1, 1.8, -0.1]],
    'interp-least-squares': ['Four points (0,1), (1,3), (2,1.4), (3,4) with the best line and visibly large squares of its residuals, framed on the data and the line segment', [field('Točka 2, y', 3, 'number'), field('Točka 3, y', 1.4, 'number')], [-0.9, 4.7, 4.9, -0.1]],
    'interp-hermite': ['Default points with the Catmull-Rom curve and its tangents', []],
    'interp-subdivision': ['Default control polygon with the first refinement of the subdivision curve (one Naslednji korak)', [button('Naslednji korak')]],
    'bspline-basis': ['Default clamped quadratic knot vector (0, 0, 0, 1, 2, 2, 2) with the basis functions, the knot editor and the slider at its opening parameter', [], [-0.35, 1.15, 2.35, -0.6]],
    'bspline-deboor': ['Default B-spline with its control polygon and the full de Boor triangle (two Naslednja raven) at the opening parameter', [button('Naslednja raven', 2)], [-0.45, 2.6, 4.45, -0.4]],
    'bspline-insertion': ['Cubic B-spline with the double knot u = 2, its control polygon and the curvature comb with the jump at the double knot', [field('Primer', 'cubic', 'select')], [-0.9, 3.4, 6.9, -1.4]],
    'bspline-extraction': ['Default quadratic B-spline with its control polygon and the Bezier pieces drawn in separate colours with the piece readout', [], [-0.35, 2.55, 4.8, -0.6]],
    'bspline-nurbs': ['Default NURBS circle: nine control points on the control square with corner weights sqrt(2)/2, the unit-circle overlay off, and the radial-error readout', [], [-2.37, 1.45, 2.37, -1.45]],
    'bspline-blossom': ['Default quadratic blossom on the L2 example: arguments a = 0, b = 1/2, the two interpolation levels to f(0, 1/2) = (0.5, 1), the Bezier polygon of the segment and the curve', [], [-0.45, 2.6, 4.45, -0.4]],
    'linear-function': ['Unchanged line with its slope triangle', [], [-0.8, 6.5, 3, -1.5]],
    'exponential-function': ['Original growth region and reference points', [], [-1.5, 5, 2.5, -0.6]],
    'trigonometric-functions': ['One recognizable sine cycle and coordinate context', [], [-0.6, 1.8, 6.8, -1.8]],
    'function-transformation': ['Default transformed graph with the faint base graph and the marked point mapped to its image', [], [-6, 7, 12, -9]],
    'polynomial-zeros': ['Default polynomial with its zeros marked and the multiplicity of each', [], [-5, 6, 5, -6]],
    'geometric-series': ['Default geometric series with its partial-sum bars and the limit', [], [-1, 3.5, 12, -1.5]],
    'conic-focal': ['Default conic with its focus, directrix and the focal distances', [], [-5.3, 3.6, 6.5, -3.6]],
    'rational-function': ['Default rational function with its zero, pole and oblique asymptote', [], [-4.7, 8, 12.7, -2.6]],
    'function-inverse': ['Default function and its inverse mirrored over y = x with the point P and its mirror', [], [-4, 9, 11, -4]],
    continuity: ['Actual jump and distinct open and closed endpoints', [], [-2.3, 4.3, 3.2, -1]],
    derivative: ['Distinct tangent and nearby secant on the original quadratic', [toggle('Prikaži tangento (natančna mejna premica)')], [-0.4, 5, 2.5, -1]],
    'definite-integral': ['Six coarse left rectangles distinguish approximation from integrand', [field('Podintervali n', 6)], [-0.3, 4.8, 2.4, -0.5]],
    'area-between-curves': ['Both intersections and the genuine shaded region', [field('Druga meja b', 3.2, 'number')], [0.1, 5, 3.9, -0.5]],
    'arc-length': ['Original arc and visibly coarse two-segment approximation', [], [-0.4, 2, 3.6, -0.7]],
    'root-finding': ['Default Newton tangent step on the quadratic example with the start and the next iterate', [button('Naslednji korak')], [-4.5, 6, 4.5, -3]],
    quadrature: ['Default two-subinterval trapezoid on sin with the error visible against the exact area', [], [-1, 2.6, 4.8, -1.8]],
    'euler-method': ['Default direction field with the Euler polyline, the dashed exact curve and the initial point', [], [-1.2, 3, 2.6, 0.7]],
    bisection: ['First exact halving with midpoint and discarded half before further narrowing', [button('Naslednji korak')], [0.85, 2.3, 2.15, -1.25]],
    'mean-value': ['Shallower tangent and fixed secant before the matching-point discovery', [field('Točka dotika c', 0.5, 'number')], [-0.3, 4.8, 2.4, -0.5]],
    accumulation: ['Accumulation function revealed beside integrand and signed area', [toggle('Akumulacija A')], [-0.5, 2.6, 6.5, -1.4]],
    darboux: ['Coarse lower and upper sums on the unchanged interval', [], [-0.3, 4.8, 2.4, -0.5]],
    extrema: ['Classification revealed for the original quadratic interval', [toggle('Klasifikacija')], [-1.4, 4.8, 2.4, -1.8]],
    convexity: ['Chord, tangent and convex curve before revealing the second-derivative conclusion', [], [-1.4, 3, 1.9, -1]],
    taylor: ['Exponential and quadratic Taylor polynomial with visible error away from the fixed center', [field('Stopnja n', 2, 'number')], [-2.6, 5, 2.2, -1.4]],
    sequence: ['Certified reciprocal tail before tightening epsilon and moving its threshold', [button('Naslednji korak', 15), field('Širina pasu ε', 0.3, 'number'), field('Prag N', 5, 'number'), toggle('Certifikat')], [0, 1.2, 18, -0.2]],
    'uniform-convergence': ['Original power sequence, limit and epsilon band at n=5', [toggle('Supremum')], [-0.08, 1.1, 0.9, -0.15]],
    'phase-portrait': ['Default linear system with the stable node of the matrix -E, one seed trajectory and the two eigen-direction lines', [], [-5.8, 4.4, 5.8, -4.4]],
    'logistic-map': ['Default map at r = 2.9 with the diagonal, the cobweb, the fixed point and the bifurcation diagram with its cursor, with room under the axis for the caption column', [], [-0.1, 1.15, 2.9, -1.3]],
    'unit-circle': ['Unit circle at the angle 0 (the opening of the radian lesson) with the sine trace unrolled to its right, framed to show the whole circle and a full turn of the trace', [field('Kot θ', 0)], [-1.6, 3, 8.3, -3.1]],
    'triangle-solver': ['Default sides-mode triangle A = (0, 0), B = (7, 0), C = (2, 4) with the cosine-rule length bars to its right and the correction readout under them', [], [-1.5, 7.2, 16.5, -3.9]],
    // The lessons' handles lie in x from -3 to 5 and y from -2 to 5 (the foot and the arc caption included); the window keeps the 840:520 aspect.
    'line-geometry': ['Default line mode with the line through P and Q, the handles and the construction of the active mode, framed around the lesson points', [], [-7, 6.5, 8.5, -3.1]],
    // The lessons' figures lie in x from -1.5 to 5.5 and y from -4 to 4.8 (the images, the captions and the mirror handles included); the window keeps the 840:520 aspect.
    isometries: ['Default mirrors mode with the motif, its two images, the mirrors and the composite, framed around the lesson figures', [], [-4.4, 5.6, 10.9, -3.9]],
    // The lessons' figures lie in x from -5 to 16 and y from -6.5 to 8 (the Thales circle, the circles of the radical mode up to the point (3, 8), the Apollonius locus circle and the far circle of the common-tangents mode); the window keeps the 840:520 aspect.
    'circle-construction': ['Default tangents mode with the circle, the point P, the tangent segments and the Thales circle, framed around the lesson figures of the four modes', [], [-7, 9.2, 19.5, -7.2]],
    // Lattice paths: the lessons open the paths view on the target (2, 2) (x from -1.5 to 9, y from -2.2 to 6.2, the captions above it and the start label below included); the window keeps the 840:520 aspect.
    // The expansion view of the same Demonstration needs the whole fixed box instead; the capture script gives that card its own window.
    'lattice-paths': ['Paths view on the target (2, 2) of the lessons: the grid, the six routes, the selected route and the captions', [field('Koraki desno a', 2, 'number'), field('Koraki gor b', 2, 'number')], [-1.5, 6.2, 12.1, -2.2]],
    // Counting tree: the lesson opens on the tree of 3 choose 2 (x from 0.6 to 23.8, y from 6.4 to 24.5, the title lines and the leaf labels included); the window keeps the 840:520 aspect.
    // The default 6 choose 3 shows the table of the six counts instead, which reaches below this window.
    'counting-tree': ['Tree of the ordered choices of 2 out of 3 with its leaves and the title lines, framed around the lesson opening', [field('Predmeti n', 3, 'number'), field('Izbrani k', 2, 'number')], [-0.5, 24.5, 30.2, 5.5]],
    'fourier-series': ['Default square wave with the partial sum, the target and the epsilon band', [], [-7.2, 3.6, 7.2, -2]],
    'prob-binomial-normal': ['Default B(20; 1/2) bars with the matching normal curve and the shaded P(X <= 8)', [], [-1.5, 0.2, 21.5, -0.03]],
    // At the default n = 1 the board shows only the uniform base density, so the poster takes the skewed example at n = 3,
    // where the standardized sum is visibly close to, but not yet on, the normal curve.
    'prob-clt': ['Skewed base density at n = 3: the standardized sum approaching the standard normal curve', [field('Primer', 'skewed', 'select'), field('Število kopij n', 3, 'number')], [-3.6, 0.47, 3.6, -0.03]],
    'prob-summary': ['Default data 4, 5, 5, 6, 6, 7, 8 with the blue mean triangle, the moss median square, the box plot and the mean +- sigma band (school rule)', [toggle('Pas okoli sredine (± standardni odklon)')], [2.4, 2.85, 11.2, -2.53]],
    'prob-correlation': ['Outlier example points (0,1), (1,2), (2,2), (3,8) with the regression line and the long residuals', [field('Primer', 'outlier', 'select')], [-1, 9, 4.5, -0.5]],
    'prob-density': ['Standard normal bell curve with the area between a = -1 and b = 1 shaded', [], [-4, 0.5, 4, -0.08]],
    // The default circle is a single epicycle, so the poster takes an outline subject (Primer select) and a cutoff (N) slider value: the chain of circles with the tip and a trace that shows the subject but is not yet exact.
    epicycles: ['Outline subject at N = 10: the chain of circles with the tip and the approximating trace, recognisably the subject but not yet exact', [field('Primer', 'slovenia', 'select'), sliderBy('[data-control="epicycle-cutoff"]', 'Epicycles cutoff N', 10)]],
    'fourier-coefficients': ['Default shape with the first coefficient bars and the partial sum', [], [-6.2, 3.8, 6.2, -3.8]],
    'fixed-point': ['First exact cobweb step before feeding successive outputs back as inputs', [button('Naslednji korak')], [-0.15, 1.2, 1.2, -0.15]],
    // Example A = [[2, -1], [1, 1]]: a1 = (2, 1), a2 = (-1, 1), det 3. The window holds the image square and the image curve's control points up to (11, 4).
    'linear-map': ['Example matrix A with the image grid, the unit square and its image, and a Bezier curve with its image', [field('Primer matrike', 'basis-default', 'select')], [-1.6, 6.6, 11.6, -1.47]],
    // z = 0.5 + 0.5i inside the unit circle, 1/z = 1 - i outside it; w = 2 + i is the farthest object. The window keeps the 360:220 aspect so the circle stays round.
    'complex-reciprocal': ['Example z = 0.5 + 0.5i inside the unit circle with its conjugate, w = 2 + i and the revealed reciprocal 1/z = 1 - i outside the circle', [field('Primer obratne vrednosti', 'inside', 'select'), toggle('Obratna vrednost')], [-1.5, 1.2835, 2.7, -1.2835]],
    // w = 2i, n = 3: the roots lie on a circle of radius 2^(1/3) = 1.26 at 30, 150 and 270 degrees; w is the highest object.
    'complex-roots': ['Example w = 2i with n = 3: the three roots on their circle joined into the equilateral triangle', [field('Primer korenov', 'two-i', 'select'), toggle('Koreni'), toggle('N-kotnik')], [-3.19, 2.35, 3.19, -1.55]],
    // M6 and M7 example cards (the graph's own view; the chapter card opens the lesson's first scene and ignores the controls here).
    // z = 0,9 + 0,4i has modulus 0,985, so z, z², …, z⁸ all stay near the unit circle in view; the clip steps the exponent 8 → 1 → 8.
    'complex-power': ['z = 0.9 + 0.4i with the powers up to n = 8 spiralling round the dashed unit circle, joined by the path through them', [field('z, Re', 0.9, 'number'), field('z, Im', 0.4, 'number'), field('Eksponent n', 8, 'number')], [-2.1273, 1.3, 2.1273, -1.3]],
    'complex-euler': ['Default angle 30 degrees on the unit circle with the velocity arrow and the partial sum of degree 5', []],
    orientation: ['Default left turn p=(0,0), q=(4,0), r=(3,2) with line pq and the shaded triangle pqr', [], [-1.2, 3.6, 5.6, -1.2]],
    'polygon-area': ['The hull pentagon with its triangle fan and lattice points in the polygon area workspace', [], [-2.6, 6.4, 6.6, -1.4]],
    'convex-hull': ['Sample 1 of nine points after a few Next steps of the monotone chain trace, with the hull so far', [button('Naslednji korak', 4)], [-2.6, 6.4, 6.6, -1.4]],
    // The notched pentagon (0,0), (6,0), (6,4), (3,2), (0,4) with q = (3,1) and the ray overlay; the window keeps the 360:220 aspect so the grid cells stay square.
    'point-in-polygon': ['The notched pentagon with the query point q=(3,1) and its ray to the right crossing the boundary once', [toggle('Poltrak')], [-1.4, 4.69, 7.4, -0.69]],
    // Sample 1 of the monotone chain in chain mode (the default view of the robustness graph) after four Next steps; the window keeps the 360:220 aspect.
    'hull-robustness': ['Sample 1 of nine points after a few Next steps of the monotone chain in chain mode, under the default pop rule', [button('Naslednji korak', 4)], [-2.9, 5.5, 6.9, -0.5]],
    // The default crossing pair, quadratics (0,0), (2,4), (4,0) and (0,3), (2,-1), (4,3), after six Next steps: the discard verdict at depth 3, where 8 of the 64 piece pairs remain near the two crossings. The curves span x 0 to 4, y 0 to 3 and the hulls reach y -1; the window keeps the 720:440 aspect (9.16:5.6).
    'bezier-hulls': ['Default crossing pair of quadratic Bezier curves at subdivision depth 3 after six Next steps: the hulls of the pieces still in a pair cluster around the two crossings, the other pieces drawn thin and unfilled', [button('Naslednji korak', 6)], [-2.58, 4.3, 6.58, -1.3]],
    // Default pentagon (0,0), (6,0), (6,4), (3,2), (0,4) with the reflex vertex (3,2).
    'ear-clipping': ['Default pentagon with one reflex vertex at the end of its 12-step ear-clipping trace, cut into three triangles', [button('Naslednji korak', 11)], [-0.8, 4.8, 6.8, -0.8]],
    // Sample 1: intervals [0,4], [2,7], [3,5], [6,9], [8,10] on rows 1 to 5.
    'interval-sweep': ['Sample 1 of five intervals at step 5 of the sweep: the sweep line at x = 2 with the first overlapping pair', [button('Naslednji korak', 4)], [-1, 6, 11, 0]],
    // Sample 1: four segments spanning x 0..6 and y -1..5.
    'segment-intersections': ['Sample 1 of four segments at step 25 of 47 of the Bentley-Ottmann sweep: the sweep line at y = 2 and the intersections found above it', [button('Naslednji korak', 24)], [-0.8, 5.8, 6.8, -1.8]],
    // Default triangle A(0,0), B(7,0), C(2,5): circumcircle about O = (7/2, 3/2) with R = 3.81 spans y -2.31..5.31; the window keeps 360:220 around it.
    'triangle-centres': ['Default acute triangle with all four notable points G, O, I, H, their constructions and the circumcircle', [toggle('Središče očrtane krožnice O (simetrale stranic)'), toggle('Središče včrtane krožnice I (simetrale kotov)'), toggle('Višinska točka H (višine)')], [-3.55, 5.81, 10.55, -2.81]],
    // The same triangle and circle; the glider P at t = 90 is the top of the circle (3.5, 5.31), on the arc of C, with both inscribed angles and the central angle marked.
    'inscribed-angle': ['Default chord AB with the inscribed angles at C and P, the central angle at O and the radii OA, OB', [toggle('Polmera OA in OB')], [-3.55, 5.81, 10.55, -2.81]],
    // The same triangle and window; the default overlays (O, G, H, the Euler line, the nine-point circle about N) plus the nine points and the circumcircle.
    'euler-line': ['Default triangle with O, G and H on the Euler line, the nine-point circle about N through its nine points, and the circumcircle', [toggle('Devet točk (krogci: razpolovišča stranic, kvadratki: vznožja višin, rombi: razpolovišča daljic AH, BH, CH)'), toggle('Očrtana krožnica')], [-3.55, 5.81, 10.55, -2.81]],
    // The same triangle; P at t = 60 on the circumcircle (5.40, 4.80) with all overlays on (the defaults). The foot E on CA is at (2.40, 6.00),
    // above the sibling window, so the top rises to 6.6 and the width keeps 360:220 about x = 3.5.
    'simson-line': ['Default triangle with P on the circumcircle at t = 60, the perpendiculars from P to the side lines, the collinear feet D, E, F on the Simson line and the pedal triangle', [], [-6.8, 6.6, 8.6, -2.81]],
    // Example "circle not through the centre": C = (0,0), r = 2; the circle about (3,0) with radius 1 maps to the circle about (3/2,0) with radius 1/2.
    // The window spans the circle of inversion (y -2..2) and the source circle (x up to 4) and keeps 360:220 about x = 1.
    inversion: ['Example circle not through the centre: the circle of inversion about C, the circle about (3,0) and its image circle about (3/2,0)', [field('Primer', 'not-through-centre', 'select')], [-3.25, 2.6, 5.25, -2.6]],
    // Default B2 example: n = 7 points, hull k = 5, starting triangulation T0 (2n - 2 - k = 7 triangles).
    'point-set-triangulation': ['Default seven points with their starting triangulation T0 drawn as triangle edges', [], [-4.18, 9, 12.18, -1]],
    // Default quad (0,0), (4,0), (5,3), (0,2) with diagonal ac; the first Next step tests that edge and shows its circumcircle.
    'delaunay': ['Default quadrilateral abcd with diagonal ac at the first Lawson edge test, with the circumcircle of the tested triangle', [button('Naslednji korak', 1)], [-2, 4.78, 6, -0.11]],
    // Default polygon (0,0), (4,3), (8,0), (12,8), (8,5), (4,8): x 0..12, y 0..8. At step 8 of 14 the split vertex v2 = (4,3) has joined its helper v5 = (8,5) by the first diagonal.
    'monotone-partition': ['Default hexagon with one split vertex at step 8 of 14 of the monotone partition sweep: the sweep line, the vertex types and the diagonal v2-v5 just added', [button('Naslednji korak', 8)], [-2.18, 9, 14.18, -1]],
    // The same polygon (x 0..12, y 0..8) and window. At step 33 of 43 the partition is done (diagonal v2-v5); the first piece is triangulated and the second is under way with its two chains and stack.
    'monotone-triangulation': ['Default hexagon at step 33 of 43 of the monotone triangulation: the diagonal v2-v5, the finished first piece and the second piece with its chains and stack', [button('Naslednji korak', 33)], [-0.68, 9, 15.68, -1]],
    // Default sites A (0,5), B (-4,3), C (4,3), D (0,-3); the run box is x -6..6, y -5..7 (the circle of B, A, C and the sweep line start above A). The window keeps 360:220 around it.
    fortune: ["Default sites A to D at step 5 of Fortune's algorithm: the sweep line at D, the beach line, the scheduled circle and the dashed cancelled circle (false alarm)", [button('Naslednji korak', 4)], [-11.05, 7.75, 11.05, -5.75]],
    // Default seven sites (x -1..9, y 0..8); the seven Voronoi vertices span x 0.33..9.1, y -1..5.93 and the query point is (4,2). The window keeps 360:220 around them.
    voronoi: ['Default seven sites with their Voronoi cells and vertices, the cell of the site nearest the query point highlighted', [], [-5.16, 9.2, 13.16, -2]],
    // The Trapez example (Primeri select, value trapezoid): sites (0,0), (8,0), (9,5), (-1,5) are cocircular, so the Voronoi vertex (4, 3.4) has degree 4; the query point is (4,2). x -1..9, y 0..5.
    'voronoi-degenerate': ['Cocircular trapezoid example in the degenerate-sites workspace: four sites on one circle meet in a single degree-4 Voronoi vertex', [field('Primeri', 'trapezoid', 'select')], [-2.5, 6.45, 10.5, -1.5]],
    // The solids graph frames itself (the camera fitted to the cube and its cutting plane). The lesson cards open on the cube cut at half height and on the square prism cut at z = 0.
    // The recipe writes the horizontal plane z = 1/2 as 4z = 2 (normal (0, 0, 4), offset 2): the same plane, but the offset slider (step 1/4) then moves it in steps of 1/16, enough distinct frames for the clip.
    solids: ['Cube cut by the horizontal plane z = 1/2 (normal (0, 0, 4), offset 2): the lower part of the cube, the highlighted section and the translucent plane, framed by the view', [field('Normala, komponenta z', 4, 'number'), field('Odmik ravnine', 2, 'number')]],
    'patch-coons': ['Default Coons patch, fitted to the preview frame, with its four boundary curves, control net and shaded surface', [button('Ponastavi pogled')]],
    'projective-cross-ratio': ['Default central projection of four points A, B, C, D from the centre O onto the second line, with both cross-ratios 9/8', [], [-14, 9, 14, -7]],
    'projective-pascal': ['Default Pascal hexagon inscribed in the ellipse with the three intersections of opposite sides on one line', [], [-12, 10.5, 12, -10.5]],
    'projective-pole-polar': ['Default point P outside the ellipse with its polar and the two tangents from P', [], [-12, 10.5, 12, -10.5]],
    'projective-five-point': ['Default five points on an ellipse with the unique conic through them and the highlighted arc', [], [-12, 10.5, 12, -10.5]],
    'projective-three-views': ['Default circle, line L and the two image views of the circle under the projective map; L is set to c = 1.4, close above the circle, so the image ellipse is large enough to see', [field('Višina premice L (c)', 1.4)], [-11.6, 7.2, 11.6, -7]],
    'patch-tensor': ['Default bicubic dome, fitted to the preview frame, with control net, boundary curves and iso-curves', [button('Ponastavi pogled')]],
    'patch-decasteljau': ['Default bicubic dome, fitted to the preview frame, in the de Casteljau workspace with control net, boundary curves and iso-curves', [button('Ponastavi pogled')]],
    'patch-derivatives': ['Default bicubic dome, fitted to the preview frame, in the derivatives workspace with control net, boundary curves and iso-curves', [button('Ponastavi pogled')]],
    'patch-subdivision': ['Default bicubic dome, fitted to the preview frame, split at u0 = 0.4 in the subdivision workspace with the two piece nets, the cut curve and the iso-curves', [button('Ponastavi pogled')]],
    'patch-joins': ['Default C1 join of two bicubic patches, fitted to the preview frame, in the joins workspace with both control nets, the shared boundary, the two cross-boundary derivative arrows and the iso-curves', [button('Ponastavi pogled')]],
    'patch-triangular': ['Default cubic triangular patch, fitted to the preview frame, with control net, boundary curves and iso-curves', [button('Ponastavi pogled')]],
};

// Surface demonstrations (`view: 'surface'`) are framed by a camera, not a board window. The camera is the one the
// route's default Preset ships (patchPresetCollections.ts; bicubic dome target [0, 0, 1.25], cubic triangular net target [0, 0, 1], az -0.9, el 0.5) with the
// distance "Ponastavi pogled" fits to the 360:220 preview host; the capture asserts the live view has exactly this camera.
const surfaceCameras = {
    // The default cube cut by z = 1/2 in the camera the solids graph fits to the 360 x 220 preview host (az and el of DEFAULT_SOLIDS_STATE; the distance is the fit measured by the row preflight).
    solids: {az: -0.9, el: 0.5, distance: 5.149799955071211, target: [0.5, 0.5, 0.5]},
    'patch-coons': {az: -0.9, el: 0.5, distance: 8.61854044951079, target: [1.5, 1.5, 0.5]},
    'patch-tensor': {az: -0.9, el: 0.5, distance: 8.167849250854438, target: [0, 0, 1.25]},
    // Both tensor-patch workspaces start from the same default bicubic dome Preset as `patch-tensor`.
    'patch-decasteljau': {az: -0.9, el: 0.5, distance: 8.167849250854438, target: [0, 0, 1.25]},
    'patch-derivatives': {az: -0.9, el: 0.5, distance: 8.167849250854438, target: [0, 0, 1.25]},
    'patch-subdivision': {az: -0.9, el: 0.5, distance: 8.167849250854438, target: [0, 0, 1.25]},
    // Two patches side by side: fitCameraTo over both nets at the 360:220 host, the fit "Ponastavi pogled" (resetView) makes.
    'patch-joins': {az: -0.9, el: 0.5, distance: 13.877168517348197, target: [1.5, 0, 0]},
    'patch-triangular': {az: -0.9, el: 0.5, distance: 7.373018307821979, target: [0, 0, 1]},
};
// Surfaces whose default scene publishes no editable control points: `patch-subdivision` shows the piece nets instead
// (the original points are not editable then, so the view's scene has `points: []`). The count is declared, not assumed;
// every other surface must publish at least one. The camera is still the one fitted to the original net, whose convex
// hull contains both piece nets, so the pieces are framed too.
const surfaceControlPointCounts = {'patch-subdivision': 0, solids: 0};
// Projected control points must clear the frame edge by this many CSS pixels, so no control sphere is cropped.
const SURFACE_FRAME_MARGIN_PX = 6;

// Capture-text policy (docs/specs/site-walkthrough-graphs-and-captures.md, C1): a recipe in this table hides every board text object
// except lines matching `keep`, and removes `strip` matches from kept plain-text lines. A recipe not listed keeps today's behaviour.
const captureText = {
    'curve-envelope': {keep: [], strip: []},
    'interp-subdivision': {keep: [], strip: []},
    // Interpolation: the curves, points and squares carry the idea; no board text on these four posters.
    'interp-lagrange': {keep: [], strip: []},
    'interp-runge': {keep: [], strip: []},
    'interp-least-squares': {keep: [], strip: []},
    'interp-hermite': {keep: [], strip: []},
    // Keep only the correlation line, as `r = 0,8468`; the title and the regression-line label go.
    'prob-correlation': {keep: [/\br = /], strip: [/^Korelacijski koeficient /]},
    // Distribution and bell curve: the area and its bounds are the subject. The distribution name and the readout lines are in the Odčitki card now, so the board carries no caption to keep.
    'prob-density': {keep: [], strip: []},
    'prob-binomial-normal': {keep: [], strip: []},
    // The standardized sum approaching the normal curve, and the data with their mean and median, need no words on the poster.
    'prob-clt': {keep: [], strip: []},
    'prob-summary': {keep: [], strip: []},
    // Degree reduction: the cubic, its reduction and the two polygons carry the idea; the status sentences go (the inspector keeps them).
    reduction: {keep: [], strip: []},
    // PH offsets: the offset family is the subject; the arc-length readout and the MathJax names L1..L3 go.
    'ph-cubic': {keep: [], strip: []},
    'ph-quintic': {keep: [], strip: []},
    // Parameterization: the sample markers carry the idea; the t, s(t) and L readouts go.
    'uniform-parameterization': {keep: [], strip: []},
    'arc-length-param': {keep: [], strip: []},
    // Curve geometry: the tags T and N name the two drawn arrows and stay; the curvature, radius and angle readout lines go.
    'curve-curvature': {keep: [/^[TN]$/], strip: []},
    // The evolute poster keeps the tags E, N and T that name the evolute point and the two arrows.
    'curve-evolute': {keep: [/^[TNE]$/], strip: []},
    // The comb, the offset and the cycloid are carried by their curves and markers; no board text on these posters.
    'curve-comb': {keep: [], strip: []},
    'curve-offset': {keep: [], strip: []},
    'curve-parametric': {keep: [], strip: []},
    // Conic focal: the four readout lines go; the blue |PF| and the rust red |Pd| segments carry the ratio.
    'conic-focal': {keep: [], strip: []},
    // Three views: the captions of the panels and the label of L go; moss marks the original and blue the image.
    'projective-three-views': {keep: [], strip: []},
    // Rational curves: the weight labels (smartlabels) go; the control polygon, the curve and its markers carry the idea, the weights are checked from the model.
    'rational-extrapolation': {keep: [], strip: []},
    'rational-subdivision': {keep: [], strip: []},
    // Farin points: the ratio numbers and the weights go; the Farin points and the curve carry the idea.
    farin: {keep: [], strip: []},
    // Analysis, keep the function name: the graph is named by its f(x) line; the other readouts go (root-finding is hidden only,
    // never stripped: its clip row reads "korak N, napaka E" from the page).
    bisection: {keep: [/^f\(x\) = /], strip: []},
    'root-finding': {keep: [/^f\(x\) = /], strip: []},
    // Mean value: the formula line would sit on the axis numbers once the readout is gone, and the parabola needs no name.
    'mean-value': {keep: [], strip: []},
    // Analysis, no board text: areas, steps, bounds, series and coefficients are carried by the graphs and markers.
    quadrature: {keep: [], strip: []},
    darboux: {keep: [], strip: []},
    taylor: {keep: [], strip: []},
    'uniform-convergence': {keep: [], strip: []},
    'fourier-series': {keep: [], strip: []},
    'fourier-coefficients': {keep: [], strip: []},
    // Function concepts (B8a second half): each graph is named by its formula or tag; readouts and captions go.
    // Families-prep F5: the long legend, caption and readout lines go; the linear program keeps its vertex coordinates, the logistic map its r marks.
    'logistic-map': {keep: [/^r = /], strip: []},
    // Phase portrait: the captions of the seed, the equilibrium, the matrix columns and the eigen-lines crowd the board; the trajectory and the eigen-lines carry the picture, so no board text.
    'phase-portrait': {keep: [], strip: []},
    // Curve kinematics: the legend lines (the point, the path, the arrows and their scales) and the arrow tags cross the path at card size; the moving point, the path and the arrows carry the picture.
    'curve-kinematics': {keep: [], strip: []},
    'linear-program': {keep: [/^\(-?\d+; -?\d+\)$/], strip: []},
    // Cobweb: the map equation and the fixed point stay without their Slovenian words (`y = 0,5·x + 1`, `x* = 2`); the diagonal, start and iterate captions go.
    'recursion-cobweb': {keep: [/^preslikava y = /, /^negibna točka x\* = \S+$/], strip: [/^preslikava /, /^negibna točka /]},
    // The race lines, track names, per-track times and the clock are Slovenian words or numbers that cannot stand without their names (C3: poster text is language-neutral); only g stays. The clock stripped of its word would be a floating "0 s" with no anchor, so it goes too.
    'mechanics-descent': {keep: [/^g = /], strip: []},
    // Contour map: the legend rows and the probe label are Slovenian words; the level curves, the probe and the axes carry the picture.
    'contour-map': {keep: [], strip: []},
    // The wave labels "1+2", "1-2" and "2" follow their waves as the phase moves, so the loop would not close with them.
    waves: {keep: [], strip: []},
    'fixed-point': {keep: [/^x1$/], strip: []},
    'function-inverse': {keep: [/^f\(x\) = /], strip: []},
    'polynomial-zeros': {keep: [/^×[2-9]$/, /^p\(x\) = /], strip: []},
    // The asymptote names sit on the y-axis tick numbers (4 and 8): nothing kept.
    'rational-function': {keep: [], strip: []},
    'geometric-series': {keep: [], strip: []},
    continuity: {keep: [], strip: []},
    'definite-integral': {keep: [/^f\(x\) = /], strip: []},
    // The value labels f(-1), f(0), f(2) lie on the axis tick numbers and the dashed guides: nothing kept.
    extrema: {keep: [], strip: []},
    'arc-length': {keep: [/^f\(x\) = /], strip: []},
    // Repaired capture tooling (B8e): the sequence keeps its N tag; the accumulation keeps its plus sign; the Euler readouts are values the motion shows.
    sequence: {keep: [/^N( = \d+)?$/], strip: []},
    'euler-method': {keep: [], strip: []},
    accumulation: {keep: [/^\+$/], strip: []},
    derivative: {keep: [/^f\(x\) = /], strip: []},
    // The curve names stay; the area readout and the formulas go.
    'area-between-curves': {keep: [/^[fg]$/], strip: []},
    // Maps and plane geometry (B8b): the axis names Re and Im stay; the number lines and the formulas go. complex-multiplication is hidden
    // only (strip is empty): its clip row reads the board textContent, which display:none keeps.
    'complex-multiplication': {keep: [/^(?:Re|Im)$/], strip: []},
    // complex-reciprocal and complex-roots draw no axes, so the axis names Re and Im would float with nothing to name: Remove.
    'complex-reciprocal': {keep: [], strip: []},
    'complex-roots': {keep: [], strip: []},
    // Complex power and Euler circle: the readout and legend lines are Slovenian words; the powers and the circle carry the picture (revisit once the poster is seen).
    'complex-power': {keep: [], strip: []},
    'complex-euler': {keep: [], strip: []},
    'triangle-centres': {keep: [], strip: []},
    inversion: {keep: [], strip: []},
    // Orientation: the signed value stays without its words.
    orientation: {keep: [/^[+−]\d+/], strip: [/: levi zavoj$/]},
    // Computational geometry (B8c): the edge-test words go (Delaunay: nothing kept). The sweep polygons' vertex names v1, v2, ... were kept
    // in part, but the poster shows them under the point glyph, the square and the ring of the marked vertices (overlap rule): Remove.
    delaunay: {keep: [], strip: []},
    'monotone-partition': {keep: [], strip: []},
    // B-splines and projective (B8d): the basis keeps its knot numbers; the readouts, the de Boor levels and the piece and error readouts are
    // values the motion shows; the blossom label f(0; b) sits on the dashed polygon, away from the point it names: Remove; the cross-ratio names are not on the poster: Remove.
    'bspline-basis': {keep: [/^\d(?: \(×3\))?$/], strip: []},
    'bspline-deboor': {keep: [], strip: []},
    'bspline-insertion': {keep: [], strip: []},
    'bspline-extraction': {keep: [], strip: []},
    'bspline-nurbs': {keep: [], strip: []},
    'bspline-blossom': {keep: [], strip: []},
    'projective-cross-ratio': {keep: [], strip: []},
    'projective-pascal': {keep: [], strip: []},
    // Linear map (B8f): the basis vector, the eigen and discriminant tags stay; the other readouts are values the motion shows.
    // monotone-triangulation: the vertex names v1, v2, ... sit under the point glyphs, the square and the ring of the marked vertices (as monotone-partition): Remove.
    'monotone-triangulation': {keep: [], strip: []},
    'linear-map': {keep: [/^[τδ]$/, /^Δ = 0$/], strip: []},
    // Plane geometry (B8g): the collinearity sentences go; the inscribed-angle readout keeps its values without symbols or words.
    'euler-line': {keep: [], strip: []},
    'simson-line': {keep: [], strip: []},
    'inscribed-angle': {keep: [/°/], strip: [/∠[A-Z]{3} = /g, /središčni kot = /]},
};

// Poster-only captions: the board no longer draws these lines (they are Odčitki rows), so the capture overlays them.
// linear-map: the image columns of example A, asserted exactly by the column-handle check (2, 1) and (-1, 1).
const posterCaptions = {'linear-map': 'a₁ = (2, 1), a₂ = (−1, 1)'};

const recipes = Object.fromEntries(Object.entries(targets).map(([id, [intent, actions, window]]) => [id, {
    id, intent, actions, checkpoint: actions.length ? 'after-explicit-setup' : 'keep-default',
    framing: surfaceCameras[id] ? {kind: 'surface-view', camera: surfaceCameras[id], controlPointCount: surfaceControlPointCounts[id]}
        : window ? {kind: 'coordinate-window', window} : {kind: 'finite-geometry-fit'},
    annotations: captureText[id] ? 'capture-text-policy' : surfaceCameras[id] ? 'retain-surface-view-native-labels'
        : id.startsWith('rational') || id === 'farin' ? 'retain-weight-text-hide-point-names' : 'hide-point-names-retain-concept-text',
    ...(captureText[id] ? {text: captureText[id]} : {}),
    ...(posterCaptions[id] ? {caption: posterCaptions[id]} : {}),
}]));

function sameCamera(a, b, tolerance = 1e-9) {
    return [a.az - b.az, a.el - b.el, a.distance - b.distance, ...a.target.map((v, i) => v - b.target[i])].every(d => Math.abs(d) <= tolerance);
}

/** Every projected control point lies inside the frame, clear of its edges by the margin. Returns the offenders. */
function pointsOutsideFrame(points, width, height, margin = SURFACE_FRAME_MARGIN_PX) {
    return points.filter(p => !(Number.isFinite(p.x) && Number.isFinite(p.y) && p.inFrustum !== false &&
        p.x >= margin && p.x <= width - margin && p.y >= margin && p.y <= height - margin)).map(p => p.id);
}

/** IDs of the Demonstrations whose capture is stored in the committed manifest (empty when there is none yet). */
function storedCaptureIds() {
    try { return require('./demonstration-previews/manifest.json').captures.map(c => c.id); } catch { return []; }
}

const MATH_NAMES = ['sin', 'cos', 'tan', 'exp', 'log', 'sgn', 'arg', 'Re', 'Im', 'max', 'min'];
/** Runs of three or more letters in a kept capture text, apart from mathematical function names (capability C3: no prose in a poster). */
function foreignLetterRuns(text) {
    const letter = /\p{L}/u.source;
    const names = new RegExp(`(?<!${letter})(?:${MATH_NAMES.join('|')})(?!${letter})`, 'gu');
    return text.replace(names, ' ').match(/\p{L}{3,}/gu) || [];
}

/** A recipe must name a shipped Demonstration; a shipped Demonstration needs one only while it has a stored capture. */
function validateRecipes(demonstrations, registry = recipes, captured = storedCaptureIds()) {
    const shipped = demonstrations.map(d => d.id);
    assert.deepEqual(Object.keys(registry).filter(id => !shipped.includes(id)), [], 'Recipes must exhaustively match shipped IDs (unknown recipe)');
    assert.deepEqual(captured.filter(id => !registry[id]), [], 'Recipes must exhaustively match shipped IDs (stored capture without recipe)');
    for (const [id, recipe] of Object.entries(registry)) {
        assert.equal(recipe.id, id);
        assert.ok(recipe.intent && recipe.annotations && recipe.checkpoint);
        if (recipe.text) {
            assert.ok(Array.isArray(recipe.text.keep) && Array.isArray(recipe.text.strip) &&
                [...recipe.text.keep, ...recipe.text.strip].every(pattern => pattern instanceof RegExp), `${id}: text needs RegExp keep and strip lists`);
            assert.equal(recipe.annotations, 'capture-text-policy', `${id}: a recipe with text records the capture-text-policy annotation`);
        }
        const surface = demonstrations.find(d => d.id === id).view === 'surface';
        assert.ok(surface ? recipe.framing.kind === 'surface-view' : ['coordinate-window', 'finite-geometry-fit'].includes(recipe.framing.kind),
            `${id}: framing kind ${recipe.framing.kind} does not fit a ${surface ? 'surface' : 'board'} demonstration`);
        if (surface) {
            const camera = recipe.framing.camera;
            assert.ok([camera.az, camera.el, camera.distance].every(Number.isFinite) && camera.distance > 0 &&
                Array.isArray(camera.target) && camera.target.length === 3 && camera.target.every(Number.isFinite), `${id}: invalid surface camera`);
        }
        for (const action of recipe.actions) assert.ok(['button', 'touch-board', 'toggle', 'range', 'number', 'select'].includes(action.kind), `Unsupported action ${action.kind}`);
    }
}

async function settle(page) {
    await page.evaluate(async () => {
        if (window.MathJax?.startup?.promise) await window.MathJax.startup.promise;
        if (window.MathJax?.typesetPromise) await window.MathJax.typesetPromise();
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
}

async function applyAction(page, action) {
    // The contour board reframes itself to its size after every resize until the board is touched (ContourMapGraph framePending); a click on its empty corner ends that, so the camera of the poster holds.
    if (action.kind === 'touch-board') { await page.locator('#jgbox').click({position: {x: 2, y: 2}}); await settle(page); return; }
    let control = action.selector ? page.locator(action.selector).locator('input[type="range"]').nth(action.index || 0) : action.kind === 'button' ? (action.group
        ? page.getByRole('group',{name:action.group,exact:true,includeHidden:true}).getByRole('button',{name:action.label,exact:true,includeHidden:true})
        : page.getByRole('button', {name: action.label, exact: true, includeHidden: true}))
        // A CountSetter's group is named by its label too; only the input is the control to drive.
        : (['number', 'range'].includes(action.kind) ? page.getByLabel(action.label, {exact: true}).and(page.locator('input')) : page.getByLabel(action.label, {exact: true})).nth(action.index || 0);
    // A Slider takes a typed value in its exact field, named "<label>, vrednost"; a plain number field keeps its own label.
    if (action.kind === 'number') control = await numberFieldLocator(page, action.label, control);
    // A converted graph keeps the control on the board as a puck (name = the old label); the puck takes the same actions.
    if (action.kind !== 'button' && !action.selector && await control.count() === 0) control = await puckControl(page, action.kind, action.label) || control;
    assert.equal(await control.count(), 1, `Unsupported or ambiguous ${action.kind} control: ${action.label}`);
    if (!control.isPuck && !await control.isVisible()) {
        if (!await revealInTools(page, control)) for (const tab of ['Prikaz', 'Uredi']) {
            await page.getByRole('button', {name: tab, exact: true}).click();
            // A tab shows its fields a moment after the press; wait before trying the next tab.
            if (await control.waitFor({state: 'visible', timeout: 1500}).then(() => true, () => false)) break;
        }
    }
    // Some slider captions include their current value; retain the input's DOM identity.
    if (action.kind !== 'button' && !control.isPuck) {
        const inputId = await control.getAttribute('id');
        if (inputId) control = page.locator(`[id=${JSON.stringify(inputId)}]`);
        // The Orodja card can fold again after it was opened (an earlier action remounts the card set; prob-clt, complex-reciprocal intermittently).
        if (!await control.isVisible()) await revealInTools(page, control);
    }
    if (action.kind === 'button') {
        // A converted graph folds Orodja by default; a button there is unfolded before it is pressed.
        if (!await control.isVisible()) await revealInTools(page, control);
        for (let i = 0; i < (action.count || 1); i++) {
            // A press can remount the card set and fold Orodja again (sequence, intermittently), so each press first unfolds it if needed.
            if (!await control.isVisible()) await revealInTools(page, control);
            assert.ok(await control.isEnabled(), `${action.label} unavailable at action ${i + 1}`);
            assert.notEqual(await control.getAttribute('aria-disabled'), 'true', `${action.label} unavailable`);
            await control.click();
            // A repeated press settles fully only after the last one: a MathJax typeset of the whole page after each of 33 presses
            // (monotone-triangulation) crashes the page ("Target crashed"); the frames in between only need the board to repaint.
            if (i === (action.count || 1) - 1) await settle(page);
            else await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        }
    } else if (action.kind === 'toggle') {
        await control.setChecked(action.value);
        assert.equal(await control.isChecked(), action.value);
    } else if (action.kind === 'select') {
        await control.selectOption(String(action.value));
        assert.equal(await control.inputValue(), String(action.value));
    } else if (action.kind === 'number') {
        await control.fill(String(action.value));
        await control.press('Tab');
        // NumberInput retains the typed model value but may format its blurred draft.
        // A declared display precision checks that draft; the concept's board check
        // must independently verify the full-precision mathematical coordinate.
        const displayed = action.displayDecimals === undefined ? action.value : Number(action.value.toFixed(action.displayDecimals));
        // A Slider's exact field commits the typed value a moment after blur (it first shows the previous or a transient draft), so wait for it to settle.
        let shown;
        for (let attempt = 0; attempt < 40; attempt++) {
            shown = readLocalizedNumber(await control.inputValue());
            if (shown === displayed) break;
            await page.waitForTimeout(50);
        }
        assert.equal(shown, displayed);
    } else if (control.isPuck) {
        // A range puck takes a typed entry (double-click, type, Enter); its aria-valuenow is read back.
        assert.ok(action.value >= await control.min() && action.value <= await control.max(), 'Range target out of bounds');
        await control.fill(action.value);
        for (let attempt = 0; attempt < 40 && Math.abs(Number(await control.inputValue()) - action.value) > 1e-9; attempt++) await page.waitForTimeout(50);
        assert.ok(Math.abs(Number(await control.inputValue()) - action.value) <= 1e-9, `${action.label} failed to reach ${action.value}`);
    } else {
        // Native range keyboard handling is the same supported UI path as pointer dragging.
        const config = await control.evaluate(e => ({min: Number(e.min), max: Number(e.max), step: Number(e.step) || 1}));
        await control.focus();
        await control.press('Home');
        const steps = Math.round((action.value - config.min) / config.step);
        assert.ok(steps >= 0 && action.value <= config.max && steps < 10000, 'Range target out of bounds');
        // Keyboard events are deterministic, unlike a pixel approximation to a range thumb.
        for (let i = 0; i < steps; i++) await control.press('ArrowRight');
        assert.ok(Math.abs(Number(await control.inputValue()) - action.value) <= config.step / 2 + 1e-9, `${action.label} failed to reach ${action.value}`);
    }
    await settle(page);
}

function readLocalizedNumber(value) {
    const normalized = String(value).trim().replace(/\u2212/g, '-').replace(',', '.');
    assert.match(normalized, /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/, `Invalid localized number: ${value}`);
    return Number(normalized);
}

/** The real surface view publishes its framing on the host; a fake view or a failed start does not. */
async function readSurfaceFraming(page) {
    return page.locator('#jgbox').evaluate(host => {
        const raw = host.getAttribute('data-surface-framing');
        return raw ? JSON.parse(raw) : null;
    });
}

async function surfaceOutcome(page, id) {
    const expected = recipes[id].framing.controlPointCount;
    await page.waitForFunction(declared => {
        const host = document.querySelector('#jgbox');
        const raw = host?.getAttribute('data-surface-framing');
        if (!host?.querySelector('[data-jsx-surface-view]') || !raw) return false;
        const count = JSON.parse(raw).points.length;
        return declared === undefined ? count > 0 : count === declared;
    }, expected);
    const drawn = await waitForSurfaceViewDrawn(page);
    const framing = await readSurfaceFraming(page);
    const evidence = await page.locator('#jgbox').evaluate(() => {
        return {
            readouts: Object.fromEntries([...document.querySelectorAll('[data-readout]')].map(e => [e.dataset.readout, e.querySelector('dd')?.textContent])),
            controls: [...document.querySelectorAll('input,select')].filter(e => e.closest('main')).map(e => ({label: e.getAttribute('aria-label') || e.labels?.[0]?.textContent, value: e.value, checked: e.type === 'checkbox' ? e.checked : undefined}))};
    });
    const result = {view: 'surface', ...evidence, surfaceView: drawn.view, svg: drawn.svg, drawables: drawn.drawables, camera: framing.camera, controlPointCount: framing.points.length};
    assertOutcomeEvidence(id, result);
    return result;
}

async function outcome(page, id) {
    const evidence = await page.locator('#jgbox').evaluate(container => {
        const board = Object.values(window.JXG.boards).find(b => b.container === container.id || b.containerObj === container);
        const visible = Object.values(board.objects).filter(o => o.visProp?.visible !== false && o.visProp?.visible !== 'false' && o.rendNode && getComputedStyle(o.rendNode).display !== 'none' && getComputedStyle(o.rendNode).visibility !== 'hidden');
        return {curves: visible.filter(o => o.elType === 'curve').length, lines: visible.filter(o => ['line','segment'].includes(o.elType)).length,
            circles: visible.filter(o => o.elType === 'circle').map(o => ({name: o.name, x: o.center.X(), y: o.center.Y(), r: o.Radius()})),
            points: visible.filter(o => ['point', 'glider', 'slider'].includes(o.elType)).map(o => ({type:o.elType, name: o.name, x: o.X(), y: o.Y(), fixed: o.visProp.fixed})),
            text: visible.filter(o => o.elType === 'text').map(o => o.rendNode.textContent),
            readouts: Object.fromEntries([...document.querySelectorAll('[data-readout]')].map(e => [e.dataset.readout, e.querySelector('dd')?.textContent])),
            reveals: Object.fromEntries([...document.querySelectorAll('[data-revealed]')].map(e => [e.dataset.action, e.dataset.revealed]).concat(
                [...document.querySelectorAll('.puck-strip [data-puck-key] [role="switch"]')].map(e => [e.closest('[data-puck-key]').dataset.puckKey, e.getAttribute('aria-checked')]))),
            controls: [...document.querySelectorAll('input,select')].filter(e => e.closest('main')).map(e => ({label: e.getAttribute('aria-label') || e.labels?.[0]?.textContent, value: e.value, checked: e.type === 'checkbox' ? e.checked : undefined})),
            curvePaths: visible.filter(o => o.elType === 'curve').map(o => o.rendNode.getAttribute('d'))};
    });
    assertOutcomeEvidence(id, evidence);
    return evidence;
}

// Demonstrations whose defining object is a line or polygon edge rather than a curve.
const LINE_DEFINED_IDS = new Set(['linear-function', 'orientation', 'polygon-area', 'convex-hull', 'point-in-polygon', 'hull-robustness', 'bezier-hulls', 'ear-clipping', 'interval-sweep', 'segment-intersections', 'triangle-centres', 'inscribed-angle', 'euler-line', 'simson-line', 'projective-cross-ratio', 'point-set-triangulation', 'delaunay', 'monotone-partition', 'monotone-triangulation', 'geometric-series', 'triangle-solver', 'line-geometry']);
// Demonstrations whose defining objects are JSXGraph circles.
const CIRCLE_DEFINED_IDS = new Set(['inversion', 'circle-construction']);

function assertOutcomeEvidence(id, evidence) {
    if (evidence?.view === 'surface') {
        assert.ok((evidence.surfaceView === 'board2d' && evidence.svg?.width > 0 && evidence.svg?.height > 0 && evidence.drawables > 0), `${id} surface is not drawn by the JSXGraph SVG surface view`);
        const declared = recipes[id]?.framing.controlPointCount;
        assert.ok((declared === undefined ? evidence.controlPointCount > 0 : evidence.controlPointCount === declared) && evidence.camera && Array.isArray(evidence.camera.target), `${id} missing surface control net or camera`);
        assert.ok(evidence.readouts && Array.isArray(evidence.controls), `${id} missing semantic evidence`);
        return evidence;
    }
    assert.ok(evidence && Array.isArray(evidence.points) && evidence.readouts && evidence.reveals && Array.isArray(evidence.controls), `${id} missing semantic evidence`);
    assert.ok(evidence.curves > 0 || LINE_DEFINED_IDS.has(id) && evidence.lines > 0 || CIRCLE_DEFINED_IDS.has(id) && evidence.circles?.length > 0, `${id} has no visible defining curve/line`);
    if (id === 'geometric-series') {
        const terms = readLocalizedNumber(evidence.readouts.terms);
        assert.equal(terms, 1, 'Default geometric series must show its first term');
        assert.ok(evidence.lines >= terms * 2 + 1, 'Default geometric series must show the term bar, partial-sum bar and limit segment');
        assert.equal(readLocalizedNumber(evidence.readouts.sum), 1, 'Default geometric series must show partial sum 1');
        assert.equal(readLocalizedNumber(evidence.readouts.limit), 2, 'Default geometric series must show limit 2');
    }
    if (id === 'bernstein') {
        assert.equal(evidence.curves, 4, 'Cubic Bernstein must show four functions');
    }
    if (id === 'repeated-subdivision') assert.equal(evidence.curves, 2, 'Initial subdivision checkpoint must show the two halves of one subdivision');
    if (id === 'farin') {
        assert.equal(evidence.reveals['farin-points'], 'true', 'The Farin points puck must be on');
        for (const [x,y] of [[-10/3,1],[-1,3],[3.5,0]]) assert.ok(evidence.points.some(p => Math.abs(p.x-x)<1e-8 && Math.abs(p.y-y)<1e-8), `Missing exact Farin division (${x},${y}): ${JSON.stringify(evidence.points)}`);
    }
    if (id === 'linear-map') {
        assert.ok(evidence.controls.some(c => c.label === 'Primer matrike' && c.value === 'basis-default'), 'Example A must be selected');
        for (const [x, y] of [[2, 1], [-1, 1]]) assert.ok(evidence.points.some(p => p.x === x && p.y === y), `Missing exact column handle (${x},${y}): ${JSON.stringify(evidence.points)}`);
    }
    const near = (p, x, y) => Math.abs(p.x - x) < 1e-6 && Math.abs(p.y - y) < 1e-6;
    if (id === 'complex-reciprocal') {
        assert.ok(evidence.controls.some(c => c.label === 'Primer obratne vrednosti' && c.value === 'inside'), 'The inside example must be selected');
        for (const [x, y] of [[0.5, 0.5], [0.5, -0.5], [1, -1]]) assert.ok(evidence.points.some(p => near(p, x, y)), `Missing exact point z, conjugate or 1/z (${x},${y}): ${JSON.stringify(evidence.points)}`);
        assert.ok(evidence.curves >= 3, 'Unit circle and the arrows of z and w required');
    }
    if (id === 'complex-roots') {
        assert.ok(evidence.controls.some(c => c.label === 'Primer korenov' && c.value === 'two-i'), 'The w = 2i example must be selected');
        const radius = Math.cbrt(2);
        for (const degrees of [30, 150, 270]) {
            const angle = degrees * Math.PI / 180;
            assert.ok(evidence.points.some(p => near(p, radius * Math.cos(angle), radius * Math.sin(angle))), `Missing root at ${degrees} degrees: ${JSON.stringify(evidence.points)}`);
        }
        assert.ok(evidence.points.some(p => near(p, 0, 2)), 'Missing w = 2i');
        assert.ok(evidence.curves >= 5, 'Root circle, three triangle edges and the arrow of w required');
    }
    if (id === 'euler-line') {
        // Vertices, H, G, O, N, then the side midpoints, the altitude feet and the midpoints of AH, BH, CH (all at distance sqrt(29/8) from N).
        const expected = [[0, 0], [7, 0], [2, 5], [2, 2], [3, 5 / 3], [3.5, 1.5], [11 / 4, 7 / 4],
            [3.5, 0], [4.5, 2.5], [1, 2.5], [3.5, 3.5], [28 / 29, 70 / 29], [2, 0], [1, 1], [4.5, 1], [2, 3.5]];
        for (const [x, y] of expected) assert.ok(evidence.points.some(p => near(p, x, y)), `Missing exact point (${x},${y}): ${JSON.stringify(evidence.points)}`);
        assert.ok(evidence.lines >= 4, 'Three triangle sides and the Euler line required');
    }
    if (id === 'point-set-triangulation') {
        for (const [x, y] of [[0, 0], [8, 0], [9, 6], [4, 8], [-1, 5], [3, 3], [6, 3]]) assert.ok(evidence.points.some(p => near(p, x, y)), `Missing default point (${x},${y}): ${JSON.stringify(evidence.points)}`);
        assert.ok(evidence.curves >= 13, 'One curve per edge of T0 required (3n - 3 - k = 13 edges)');
    }
    if (id === 'delaunay') {
        for (const [x, y] of [[0, 0], [4, 0], [5, 3], [0, 2]]) assert.ok(evidence.points.some(p => near(p, x, y)), `Missing default quad point (${x},${y}): ${JSON.stringify(evidence.points)}`);
        assert.ok(evidence.curves >= 5, 'One curve per quad side and the diagonal required');
    }
    if (id === 'simson-line') {
        // Vertices exactly; P = O + R(cos 60°, sin 60°) with O = (7/2, 3/2), R² = 29/2, and its feet on BC, CA, AB (glider mode, so to 1e-6).
        const r = Math.sqrt(29 / 2), px = 3.5 + r / 2, py = 1.5 + r * Math.sqrt(3) / 2;
        const foot = ([ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, s = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy); return [ax + s * dx, ay + s * dy]; };
        const expected = [[0, 0], [7, 0], [2, 5], [px, py], foot([7, 0], [2, 5]), foot([2, 5], [0, 0]), foot([0, 0], [7, 0])];
        for (const [x, y] of expected) assert.ok(evidence.points.some(p => near(p, x, y)), `Missing point (${x},${y}): ${JSON.stringify(evidence.points)}`);
        assert.ok(evidence.lines >= 4, 'The three side lines and the Simson line required');
    }
    if (id === 'inversion') {
        // C = (0,0), r = 2; the circle about (3,0), radius 1, maps to the circle about (3/2,0), radius 1/2 (exact in the kernel, so to 1e-6).
        assert.ok(evidence.controls.some(c => c.label === 'Primer' && c.value === 'not-through-centre'), 'The circle not through the centre example must be selected');
        assert.ok(evidence.points.some(p => near(p, 0, 0)), `Missing centre of inversion C: ${JSON.stringify(evidence.points)}`);
        for (const [x, y, r] of [[0, 0, 2], [3, 0, 1], [1.5, 0, 0.5]]) assert.ok(evidence.circles.some(c => near(c, x, y) && Math.abs(c.r - r) < 1e-6), `Missing circle about (${x},${y}) with radius ${r}: ${JSON.stringify(evidence.circles)}`);
    }
    if (id === 'triangle-centres' || id === 'inscribed-angle') {
        for (const [x, y] of [[0, 0], [7, 0], [2, 5]]) assert.ok(evidence.points.some(p => near(p, x, y)), `Missing default vertex (${x},${y}): ${JSON.stringify(evidence.points)}`);
        assert.ok(evidence.lines >= 3, 'The triangle sides or the chord and angle sides required');
    }
    if (id === 'triangle-centres') {
        for (const [x, y] of [[3, 5 / 3], [3.5, 1.5], [2, 2]]) assert.ok(evidence.points.some(p => near(p, x, y)), `Missing exact centre G, O or H (${x},${y}): ${JSON.stringify(evidence.points)}`);
    }
    if (id === 'inscribed-angle') {
        assert.ok(evidence.points.some(p => near(p, 3.5, 1.5 + Math.sqrt(29 / 2))), `Glider P must be at t = 90 (3.5, 5.308): ${JSON.stringify(evidence.points)}`);
    }
    if (id === 'bisection') assert.equal(evidence.readouts.step, '1', 'First exact bisection step required');
    if (id === 'fixed-point') assert.equal(evidence.readouts.step, '1', 'First exact cobweb step required');
    if (id === 'mean-value') assert.equal(evidence.readouts.c, '0,5', 'Initial tangent must be shallower than the secant');
    if (id === 'taylor') assert.equal(evidence.readouts.degree, '2');
    // Each reveal is a toggle puck keyed by its action id (accumulation, extrema, sequence, uniform-convergence).
    const reveals = {accumulation: 'show-accumulation', extrema: 'show-classification',
        'uniform-convergence': 'show-supremum', sequence: 'show-certificate'};
    if (reveals[id]) assert.equal(evidence.reveals[reveals[id]], 'true', `${id} must reveal its defining result`);
    if (id === 'sequence') assert.equal(evidence.readouts.terms, '16', 'Sixteen reciprocal sequence terms required');
    return evidence;
}

async function applyRecipe(page, recipe) {
    for (const action of recipe.actions) await applyAction(page, action);
    return recipe.framing.kind === 'surface-view' ? surfaceOutcome(page, recipe.id) : outcome(page, recipe.id);
}

// Boards whose opening scene draws no curve, line, segment or point (counting-tree opens on a table of counts): their readiness is a visible text object.
const TEXT_READY_IDS = ['counting-tree'];

/** Waits until the board has a drawn object; a text-first board (TEXT_READY_IDS) counts its visible text. */
async function waitForBoardDrawn(page, id) {
    await page.waitForFunction(textFirst => {
        const container = document.querySelector('#jgbox');
        const board = Object.values(window.JXG?.boards || {}).find(candidate => candidate.container === container?.id || candidate.containerObj === container);
        if (!container || !board || container.clientWidth < 300 || container.clientHeight < 300) return false;
        return Object.values(board.objects || {}).some(object => {
            if (!['curve', 'line', 'segment', 'point', ...(textFirst ? ['text'] : [])].includes(object.elType) || object.visProp?.visible === false || object.visProp?.visible === 'false') return false;
            const node = object.rendNode;
            if (!node?.isConnected) return false;
            if (!(textFirst && object.elType === 'text') && !(node.getAttribute?.('d') || node.getAttribute?.('x1') || node.getAttribute?.('cx'))) return false;
            const style = getComputedStyle(node);
            return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity || 1) > 0;
        });
    }, TEXT_READY_IDS.includes(id));
}

module.exports = {waitForBoardDrawn, recipes, validateRecipes, storedCaptureIds, foreignLetterRuns, applyAction, applyRecipe, outcome, settle, assertOutcomeEvidence,
    readSurfaceFraming, sameCamera, pointsOutsideFrame, SURFACE_FRAME_MARGIN_PX};
