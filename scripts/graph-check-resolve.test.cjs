const test = require('node:test');
const assert = require('node:assert');
const {graphFileOf, declarationTestOf, sharedTestsOf} = require('./graph-check-resolve.cjs');

const inventory = {demonstrations: [
    {id: 'circle', graphFile: 'src/graphs/curves/rational/RationalBezierCurveCircleGraphN.tsx'},
    {id: 'circle-construction', graphFile: 'src/graphs/compgeo/CircleConstructionGraph.tsx'},
    {id: 'linear-map', graphFile: 'src/graphs/linear/LinearMapGraph.tsx'},
]};

test('circle and circle-construction resolve to their own files, not a prefix match', () => {
    assert.equal(declarationTestOf(graphFileOf(inventory, 'circle')), 'src/graphs/curves/rational/RationalBezierCurveCircleGraphN.declaration.test.tsx');
    assert.equal(declarationTestOf(graphFileOf(inventory, 'circle-construction')), 'src/graphs/compgeo/CircleConstructionGraph.declaration.test.tsx');
});

test('linear-map resolves its own declaration test', () => {
    assert.equal(declarationTestOf(graphFileOf(inventory, 'linear-map')), 'src/graphs/linear/LinearMapGraph.declaration.test.tsx');
});

test('unknown ids and shared tests', () => {
    assert.equal(graphFileOf(inventory, 'nope'), undefined);
    assert.equal(declarationTestOf(undefined), undefined);
    const partition = {lanes: [{demonstrations: ['circle'], sharedTests: ['graphs/a.test.tsx']}]};
    assert.deepEqual(sharedTestsOf(partition, 'circle'), ['src/graphs/a.test.tsx']);
    assert.deepEqual(sharedTestsOf(partition, 'linear-map'), []);
});
