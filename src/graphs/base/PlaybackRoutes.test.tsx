import React from "react";
import {render} from "@testing-library/react";
import {MemoryRouter} from "react-router-dom";
import {afterEach, beforeAll, beforeEach, describe, expect, test, vi} from "vitest";
import {GraphHost} from "./GraphHost";
import {installBoardShims, REAL_GRAPH_TEST_TIMEOUT, waitUntil} from "./realGraphTestHarness";
import {BisectionGraph} from "../functions/BisectionGraph";
import {EpicycleGraph} from "../functions/EpicycleGraph";
import DecasteljauGraph from "../curves/bezier/DecasteljauGraph";
import {EarClippingGraph} from "../compgeo/EarClippingGraph";
import {ParametricCurveGraph} from "../curves/parametric/ParametricCurveGraph";
import {setLanguage} from "../../localization";
import type BaseGraph from "./BaseGraph";

beforeAll(installBoardShims);
beforeEach(() => setLanguage("sl"));
afterEach(() => vi.unstubAllGlobals());

/** Only the phone boundary matches (a phone); reduced motion and the rest stay false. */
function phone() {
    const original = window.matchMedia;
    vi.stubGlobal("matchMedia", (query: string) => ({...original(query), matches: query.includes("max-width: 700px")}));
}

/** The Orodja card, and with it the playback group, appears after the board's measure pass; wait for its open body. */
const mount = async (create: () => BaseGraph<any, any>) => {
    const view = render(<MemoryRouter><GraphHost create={create}/></MemoryRouter>);
    await waitUntil(() => view.container.querySelector("#board-card-tools [data-card-body]") !== null);
    return view;
};

// One route per family; the playback group of each stays in the inspector (Orodja) on a wide viewport.
const families: readonly [string, () => BaseGraph<any, any>][] = [
    ["iterative function (bisection)", () => new BisectionGraph()],
    ["trace (ear clipping)", () => new EarClippingGraph()],
    ["continuous curve (parametric roll)", () => new ParametricCurveGraph()],
];

describe.each(families)("playback group on a wide viewport: %s", (_name, create) => {
    test("the one playback group stays in the inspector", async () => {
        const {container} = await mount(create);
        const playButtons = container.querySelectorAll('[data-action="play-pause"]');
        expect(playButtons).toHaveLength(1);
        expect(container.querySelector("#board-card-tools")!.contains(playButtons[0])).toBe(true);
    }, REAL_GRAPH_TEST_TIMEOUT);
});

// Companion control: opted-in routes keep one live slider next to the group in the inspector.
describe("playback companion: epicycles", () => {
    test("the slider is once, in the inspector", async () => {
        const {container} = await mount(() => new EpicycleGraph());
        const companion = container.querySelectorAll(".playback-companion");
        expect(companion).toHaveLength(1);
        expect(container.querySelector("#board-card-tools")!.contains(companion[0])).toBe(true);
    }, REAL_GRAPH_TEST_TIMEOUT);
});

// De Casteljau's t, Play and Reset are a puck on the board (task 05), not a companion in Orodja.
describe("playback companion: De Casteljau (a puck)", () => {
    test("on a phone the phone presenter holds one playback group, with the t slider's row", async () => {
        phone();
        const view = render(<MemoryRouter><GraphHost create={() => new DecasteljauGraph()}/></MemoryRouter>);
        await waitUntil(() => view.container.querySelector(".phone-param-playback") !== null);
        expect(view.container.querySelectorAll('[data-action="play-pause"]')).toHaveLength(1);
        expect(view.container.querySelectorAll('[data-action="reset"]')).toHaveLength(1);
        expect(view.container.querySelector(".phone-param-with-playback")!.contains(view.container.querySelector('[data-action="play-pause"]'))).toBe(true);
    }, REAL_GRAPH_TEST_TIMEOUT);

    test("on a wide viewport the slider is once, in the puck strip, with Play and Reset; Orodja holds none", async () => {
        const {container} = await mount(() => new DecasteljauGraph());
        await waitUntil(() => container.querySelector('.puck-strip [data-puck-key="decasteljau-t"]') !== null);
        expect(container.querySelectorAll('[role="slider"][aria-label="Parameter t"]')).toHaveLength(1);
        expect(container.querySelector('.puck-strip [role="slider"][aria-label="Parameter t"]')).not.toBeNull();
        expect(container.querySelector('.puck-strip [data-action="play-pause"]')).not.toBeNull();
        expect(container.querySelector('.puck-strip [data-action="reset"]')).not.toBeNull();
        expect(container.querySelector("#board-card-tools .playback-companion")).toBeNull();
        expect(container.querySelector('#board-card-tools [data-action="play-pause"]')).toBeNull();
    }, REAL_GRAPH_TEST_TIMEOUT);
});
