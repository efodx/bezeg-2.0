# Lane L57 notes

## fixtures

Hits (undeclared-fixture use of complex-multiplication / rational-elevation; bernstein had none):
- src/workspace/presenter/BoardCards.test.tsx:405-407 (ComplexMultiplicationGraph, undeclared presenter: Orodja only, old inspector panels)
- src/workspace/presenter/LessonCard.test.tsx:137-138 (same, undeclared graph keeps Orodja open)
- src/graphs/base/controls/CurveOperationPanel.test.tsx:159 (RationalElevationGraph, old CurveOperation elevate button)
- src/graphs/curves/bezier/BezierCurveGraph.declaration.test.tsx:67 and src/graphs/curves/rational/RationalBezierCurveGraph.declaration.test.tsx:72 (getDeclaration() undefined)
- Not moved: src/graphs/curves/typedPointPaths.test.tsx:88-89 (loads the real graph by id; already branches on declared vs undeclared, passes both ways, comment names L57). Also real-graph tests that will need L57 updates, not fixtures: RationalOperationsConstructionFirst.test.tsx:49,115; PresetCatalog.test.tsx:101.

Stand-ins: src/graphs/undeclaredStandIns.testutil.ts (UndeclaredComplexMultiplicationGraph overrides declaration(); UndeclaredRationalElevationGraph overrides declaresRationalWorkspace() false and declaration()). Asserted values unchanged.

Proof: with temporary declaring edits on the real graphs (reverted), the 5 files passed, 63/63. With the stand-ins reduced to plain subclasses (the original behaviour), 4 failed (BoardCards, LessonCard, both declaration tests); CurveOperationPanel still passed.

Checks: tsc exit 0; just lint passed; just unit src/workspace src/graphs/base plus the two declaration tests passed.
