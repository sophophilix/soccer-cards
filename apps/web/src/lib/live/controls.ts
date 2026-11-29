import type { ChildInput, Vec } from '@soccer-cards/game';

type Action = 'pass' | 'shoot' | 'switch';
type Keys = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

const MOVES: Readonly<Record<string, Vec>> = {
	arrowup: { x: 0, y: -1 },
	w: { x: 0, y: -1 },
	arrowdown: { x: 0, y: 1 },
	s: { x: 0, y: 1 },
	arrowleft: { x: -1, y: 0 },
	a: { x: -1, y: 0 },
	arrowright: { x: 1, y: 0 },
	d: { x: 1, y: 0 }
};
const ACTIONS: Readonly<Record<string, Action>> = {
	' ': 'pass',
	enter: 'shoot',
	x: 'shoot',
	shift: 'switch',
	q: 'switch'
};
const PAUSE_KEYS: readonly string[] = ['escape', 'p'];

/** What the child asked for in one step. */
export interface Taken {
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
		const { key, repeat } = event as Event & { key: string; repeat: boolean };
		const name = key.toLowerCase();
		const move = name in MOVES;
		const kick = ACTIONS[name];
		const stop = PAUSE_KEYS.includes(name);
		if (!move && kick === undefined && !stop) return;
		event.preventDefault();
		if (repeat || held.has(name)) return;
		held.add(name);
		if (stop) pause = true;
		else action ??= kick;
	};
	const onKeyUp = (event: Event): void => {
		held.delete((event as Event & { key: string }).key.toLowerCase());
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
			const keys = [...held].flatMap((name) => MOVES[name] ?? []);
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
