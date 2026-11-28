import {ComplexMultiplicationGraph} from './complex/ComplexMultiplicationGraph';
import RationalElevationGraph from './curves/rational/RationalElevationGraph';

/** Undeclared stand-in for task 08 lane L57: the complex-multiplication graph with no declaration, so it keeps the old inspector panels. */
export class UndeclaredComplexMultiplicationGraph extends ComplexMultiplicationGraph {
    protected override declaration(): undefined { return undefined; }
}

/** Undeclared stand-in for task 08 lane L57: the rational-elevation graph that has not opted in to the rational workspace. */
export class UndeclaredRationalElevationGraph extends RationalElevationGraph {
    protected override declaresRationalWorkspace(): boolean { return false; }
    protected override declaration(): undefined { return undefined; }
}
