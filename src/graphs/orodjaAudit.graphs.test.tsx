/**
 * Task 08 control audit and its guard. Mounts every registered Demonstration and reads what the graph itself renders in
 * Orodja (see `orodjaAudit.testutil.ts`). The authority is `docs/reviews/ux-picks-app-wide/inventory/08-orodja-controls.json`
 * (written by `node scripts/inventory/08-orodja-controls.cjs` from the raw scan this test leaves in
 * `.command-logs/audit/orodja-scan.json`): a control, readout or legend the graph renders that the file does not list fails,
 * and so does a listed one the graph no longer renders (delete the entry when you fix a violation).
 */
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {act, cleanup} from '@testing-library/react';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT} from './base/realGraphTestHarness';
import {createGraph} from './base/createTestGraph';
import {allGraphFactories} from './allGraphFactories';
import type {DemonstrationId} from '../demonstrations';
import {auditKey, scanOrodja, type AuditScan} from './orodjaAudit.testutil';

const LIST = 'docs/reviews/ux-picks-app-wide/inventory/08-orodja-controls.json';
const RAW = '.command-logs/audit/orodja-scan.json';

type Listed = {controls: Array<{id: string; key: string}>; undeclared: string[]; shellDisplay: string[]};
const listed: Listed | undefined = existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : undefined;

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);
afterEach(cleanup);

const ids = Object.keys(allGraphFactories).sort() as DemonstrationId[];
const raw: Record<string, AuditScan & {error?: string}> = {};

async function tick(condition: () => boolean, ms: number): Promise<void> {
    const deadline = Date.now() + ms;
    while (!condition() && Date.now() < deadline) await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)); });
}

afterAll(() => {
    mkdirSync('.command-logs/audit', {recursive: true});
    writeFileSync(RAW, JSON.stringify({ids, scans: raw}, null, 1));
});

describe('Orodja controls of every Demonstration', () => {
    test.each(ids)('%s', async id => {
        mountGraph(createGraph(id));
        await tick(() => document.querySelector('#board-card-tools #inspector-content') !== null, 1000);
        // Pucks appear once the board has laid out; a graph without pucks waits out the short window.
        await tick(() => document.querySelector('.puck-strip [data-puck-key]') !== null, 400);
        await tick(() => false, 30);
        const scan = scanOrodja(document);
        raw[id] = scan;
        if (!listed) return;
        const shell = new Set(listed.shellDisplay);
        const seen = scan.items.filter(item => !(item.panel === 'display' && shell.has(`${item.kind}|${item.label}`))).map(item => auditKey(id, item)).sort();
        const expected = listed.controls.filter(entry => entry.id === id).map(entry => entry.key).sort();
        expect(seen, `${id}: Orodja renders controls or readouts that 08-orodja-controls.json does not list (or lists ones it no longer renders)`).toEqual(expected);
        expect(!scan.declared, `${id}: undeclared state differs from the list`).toBe(listed.undeclared.includes(id));
    });

    test('the list names only registered Demonstrations', () => {
        if (!listed) return;
        expect(listed.controls.map(entry => entry.id).filter(id => !(ids as string[]).includes(id))).toEqual([]);
        expect(listed.undeclared.filter(id => !(ids as string[]).includes(id))).toEqual([]);
    });
});
