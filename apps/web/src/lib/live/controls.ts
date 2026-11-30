import type { ChildInput, Vec } from '@soccer-cards/game';

type Action = 'pass' | 'shoot' | 'switch';
type Keys = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

const UP = { x: 0, y: -1 };
const DOWN = { x: 0, y: 1 };
const LEFT = { x: -1, y: 0 };
const RIGHT = { x: 1, y: 0 };
const MOVES: ReadonlyMap<string, Vec> = new Map([
	['arrowup', UP],
	['w', UP],
	['arrowdown', DOWN],
	['s', DOWN],
	['arrowleft', LEFT],
	['a', LEFT],
	['arrowright', RIGHT],
	['d', RIGHT]
]);
const ACTIONS: ReadonlyMap<string, Action> = new Map([
	[' ', 'pass'],
	['enter', 'shoot'],
	['x', 'shoot'],
	['shift', 'switch'],
	['q', 'switch']
]);
const PAUSE_KEYS: readonly string[] = ['escape', 'p'];

/** What the child asked for in one step. */
interface Taken {
	readonly input: ChildInput;
	readonly pause: boolean;
}

/** The child's keys and touches, read once per step. */
export interface Controls {
	readonly take: () => Taken;
	readonly setStick: (stick: Vec) => void;
	readonly act: (action: Action) => void;
	readonly requestPause: () => void;
	/** Forgets held keys and unread presses, as a pause or a lost focus must. */
	readonly release: () => void;
	readonly detach: () => void;
}

function unit(x: number, y: number): Vec {
	const length = Math.hypot(x, y);
	return length === 0 ? { x: 0, y: 0 } : { x: x / length, y: y / length };
}

function capped(stick: Vec): Vec {
	return Math.hypot(stick.x, stick.y) > 1 ? unit(stick.x, stick.y) : stick;
}

/** Listens for keys on `target` until `detach`. Presses count once, however long a key is held. */
export function createControls(target: Keys): Controls {
	const held = new Set<string>();
	let stick: Vec = { x: 0, y: 0 };
	let action: Action | undefined;
	let pause = false;

	const onKeyDown = (event: Event): void => {
		const { key, repeat, ctrlKey, metaKey, altKey } = event as Event & {
			key: string | undefined;
			repeat: boolean;
			ctrlKey: boolean;
			metaKey: boolean;
			altKey: boolean;
		};
		if (key === undefined || ctrlKey || metaKey || altKey) return;
		const name = key.toLowerCase();
		const kick = ACTIONS.get(name);
		const stop = PAUSE_KEYS.includes(name);
		if (!MOVES.has(name) && kick === undefined && !stop) return;
		event.preventDefault();
		if (repeat || held.has(name)) return;
		held.add(name);
		if (stop) pause = true;
		else action ??= kick;
	};
	const onKeyUp = (event: Event): void => {
		const { key } = event as Event & { key: string | undefined };
		if (key !== undefined) held.delete(key.toLowerCase());
	};
	const release = (): void => {
		held.clear();
		action = undefined;
		pause = false;
	};
	target.addEventListener('keydown', onKeyDown);
	target.addEventListener('keyup', onKeyUp);
	target.addEventListener('blur', release);

	return {
		take() {
			const keys = [...held].flatMap((name) => MOVES.get(name) ?? []);
			const x = keys.reduce((sum, move) => sum + move.x, 0);
			const y = keys.reduce((sum, move) => sum + move.y, 0);
			const direction = x === 0 && y === 0 ? capped(stick) : unit(x, y);
			const taken = { input: action ? { direction, action } : { direction }, pause };
			action = undefined;
			pause = false;
			return taken;
		},
		setStick(next) {
			stick = next;
		},
		act(next) {
			action ??= next;
		},
		requestPause() {
			pause = true;
		},
		release,
		detach() {
			target.removeEventListener('keydown', onKeyDown);
			target.removeEventListener('keyup', onKeyUp);
			target.removeEventListener('blur', release);
		}
	};
}
