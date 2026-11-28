import {render} from '@testing-library/react';
import {beforeEach, describe, expect, test} from 'vitest';
import {AccumulationGraph} from './AccumulationGraph';
import {FourierSeriesGraph} from './FourierSeriesGraph';
import {PuckOwnershipContext} from '../base/controls/PuckOwnership';
import {setLanguage} from '../../localization';

class EditAccumulation extends AccumulationGraph {
    edit() {
        return this.workspaceEdit();
    }
}

class EditFourier extends FourierSeriesGraph {
    edit() {
        return this.workspaceEdit();
    }
}

const headings = (node: React.ReactNode, owned: string[]) => render(<PuckOwnershipContext.Provider value={new Set(owned)}>{node}</PuckOwnershipContext.Provider>)
    .container.textContent ?? '';

beforeEach(() => setLanguage('sl'));

describe('the Razkritja heading in Orodja', () => {
    test('is left out, with its area, while the board owns every reveal as a puck', () => {
        expect(headings(new EditAccumulation().edit(), ['show-accumulation'])).not.toContain('Razkritja');
    });

    test('shows while a reveal is still a tools control', () => {
        expect(headings(new EditAccumulation().edit(), [])).toContain('Razkritja');
    });

    test('shows for a graph whose reveal is not a puck at all', () => {
        expect(headings(new EditFourier().edit(), ['show-accumulation'])).toContain('Razkritja');
    });
});
