import {useSyncExternalStore} from 'react';
import {appStorage} from '../storage/appStorage';
import type {MessageKey} from '../localization';

export type LearningLevel = 'foundations' | 'secondary' | 'university';

export const LEARNING_LEVEL_STORAGE_KEY = 'bezeg-learning-level';

export const levelNames = {
    foundations: 'level_foundations',
    secondary: 'level_secondary',
    university: 'level_university',
} as const satisfies Record<LearningLevel, MessageKey>;

const validLevels: readonly LearningLevel[] = ['foundations', 'secondary', 'university'];
const listeners = new Set<() => void>();
let level: LearningLevel | null = null;
let revision = 0;

function parseLevel(value: string | null): LearningLevel | null {
    return validLevels.find(candidate => candidate === value) ?? null;
}

try {
    level = parseLevel(appStorage.getItem(LEARNING_LEVEL_STORAGE_KEY));
} catch {
    level = null;
}

function notify() {
    revision++;
    listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

const snapshot = () => revision;

if (typeof window !== 'undefined') {
    window.addEventListener('storage', event => {
        if (event.key !== `bezeg-2.0:${LEARNING_LEVEL_STORAGE_KEY}`) return;
        level = parseLevel(event.newValue);
        notify();
    });
}

/** The current validated browser-local choice, or null until one is made. */
export function currentLearningLevel(): LearningLevel | null {
    return level;
}

/** Save a valid level; malformed values are ignored. */
export function setLearningLevel(value: unknown): LearningLevel | null {
    const next = parseLevel(typeof value === 'string' ? value : null);
    if (!next) return level;
    try {
        appStorage.setItem(LEARNING_LEVEL_STORAGE_KEY, next);
    } catch {
        // The current visit can still continue when browser storage is unavailable.
    }
    if (level !== next) {
        level = next;
        notify();
    }
    return level;
}

/** React subscription to the browser-local learning level. */
export function useLearningLevel(): LearningLevel | null {
    useSyncExternalStore(subscribe, snapshot, snapshot);
    return level;
}
