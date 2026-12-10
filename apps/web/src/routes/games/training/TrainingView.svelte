<script lang="ts">
	import { onMount } from 'svelte';
	import { ratingBonus, TRAINING_SESSIONS, trainCard } from '@soccer-cards/game';
	import type { Card, CardId, CheckedCardSet, PlayerState } from '@soccer-cards/game';
	import { resolve } from '$app/paths';
	import CardFront from '../../../lib/cards/CardFront.svelte';
	import CardSlot from '../../../lib/cards/CardSlot.svelte';
	import { openCollection, saveNotice } from '../../../lib/collection/collection-session.ts';
	import type { CardFace } from '../../../lib/data/card-face-from-summary.ts';
	import type { PlayerStore } from '../../../lib/state/player-store.ts';
	import { cardPropsOf } from '../../packs/card-props.ts';
	import { SESSION_ENTRIES, type SessionEntry } from './training-sessions.ts';
	import {
		barPercent,
		coinsText,
		lastName,
		outcomeText,
		pointsHeading,
		ratingLabel,
		ratingValue,
		trainedRatings
	} from './training-words.ts';

	interface Props {
		readonly sessions?: readonly SessionEntry[];
	}
	const { sessions = SESSION_ENTRIES }: Props = $props();

	interface Done {
		readonly points: number;
		readonly percent: number;
		readonly coins: number;
		readonly message: string;
	}
	type Stage = 'loading' | 'failed' | 'list' | 'card' | 'play' | 'done';

	let stage = $state<Stage>('loading');
	let player = $state.raw<PlayerState>();
	let cardSet = $state.raw<CheckedCardSet>();
	let faces = $state.raw<ReadonlyMap<CardId, CardFace>>(new Map());
	let store = $state.raw<PlayerStore>();
	let cardId = $state<CardId>();
	let entry = $state.raw<SessionEntry>();
	let done = $state.raw<Done>();
	let notice = $state('');
	let announcement = $state('');

	interface Favourite {
		readonly card: Card;
		readonly face: CardFace;
	}
	const favourites = $derived.by((): readonly Favourite[] => {
		const state = player;
		if (state === undefined || cardSet === undefined) return [];
		return cardSet
			.filter((card) => state.favourites.includes(card.id) && (state.collection[card.id] ?? 0) > 0)
			.flatMap((card) => {
				const face = faces.get(card.id);
				return face === undefined ? [] : [{ card, face }];
			})
			.sort((a, b) => b.card.overall - a.card.overall);
	});
	const chosen = $derived(favourites.find((each) => each.card.id === cardId));
	const training = $derived(
		player !== undefined && cardId !== undefined && Object.hasOwn(player.training, cardId)
			? player.training[cardId]
			: undefined
	);

	// A card that stops being a favourite, here or in another tab, sends its screens back to the list.
	const screen = $derived<Stage>(
		stage !== 'loading' && stage !== 'failed' && chosen === undefined ? 'list' : stage
	);

	onMount(() => {
		void open();
		return () => unsubscribe?.();
	});
	let unsubscribe: (() => void) | undefined;

	async function open(): Promise<void> {
		stage = 'loading';
		const session = await openCollection();
		player = session.state;
		if (!session.ok) {
			stage = 'failed';
			return;
		}
		({ store, cardSet, faces } = session);
		unsubscribe = session.store.subscribe((change) => {
			if (change.outcome !== 'not-saving') player = change.state;
		});
		stage = 'list';
	}

	function focusHeading(heading: HTMLElement): void {
		heading.focus();
	}

	function pick(id: CardId): void {
		cardId = id;
		stage = 'card';
	}

	function begin(session: SessionEntry): void {
		entry = session;
		done = undefined;
		stage = 'play';
	}

	function finish(points: number): void {
		if (stage !== 'play' || player === undefined || chosen === undefined || entry === undefined) {
			return;
		}
		const { card, face } = chosen;
		const result = trainCard(player, { card, sessionId: entry.id, points });
		if (!result.ok) {
			stage = 'card';
			return;
		}
		const { state, coins, levelUp, fullyTrained } = result.value;
		notice = (store && saveNotice(store.save(state))) ?? '';
		player = state;
		const bonus = ratingBonus(state, card.id);
		const bonuses = trainedRatings(card, entry.id).map((name) =>
			levelUp && !fullyTrained
				? `${ratingLabel(name)} +${String(bonus[name] ?? 0)}`
				: ratingLabel(name)
		);
		const percent = barPercent(state.training[card.id]?.points ?? 0);
		const message = outcomeText({
			name: face.displayName,
			levelUp,
			fullyTrained,
			bonuses,
			percent
		});
		done = { points, percent, coins, message };
		announcement = `${pointsHeading(points)} ${message}`;
		stage = 'done';
	}
</script>

<svelte:head>
	<title>Training · Soccer Cards</title>
</svelte:head>

<main>
	<h1 class="sr-only">Training</h1>
	<p class="sr-only" role="status" aria-live="polite">{announcement}</p>
	{#if notice}<p class="banner">{notice}</p>{/if}
	{#if screen === 'loading'}
		<p>Getting your cards ready…</p>
	{:else if screen === 'failed'}
		<div>
			<h2 tabindex="-1" {@attach focusHeading}>The game can't start right now</h2>
			<p>We can't find the players. Check you are online, then try again.</p>
			<div class="row">
				<button type="button" class="btn primary" onclick={() => void open()}>Try again</button>
				<a class="btn" href={resolve('/games')}>Back to games</a>
			</div>
		</div>
	{:else if screen === 'list'}
		<div class="row"><a class="btn small" href={resolve('/games')}>Back to games</a></div>
		<h2 tabindex="-1" {@attach focusHeading}>Training</h2>
		{#if favourites.length === 0}
			<p>Make a card a favourite to train it.</p>
			<a class="btn" href={resolve('/cards')}>Go to Cards</a>
		{:else}
			<p class="muted">Pick a favourite card to train.</p>
			<div class="grid">
				{#each favourites as { card, face } (card.id)}
					{@const level = player?.training[card.id]?.level ?? 0}
					{@const percent = barPercent(player?.training[card.id]?.points ?? 0)}
					<CardSlot
						front={cardPropsOf(card, face).front}
						label={`Train ${face.displayName}, level ${String(level)}, bar ${String(percent)} percent`}
						onclick={() => {
							pick(card.id);
						}}
					/>
				{/each}
			</div>
		{/if}
	{:else if chosen !== undefined && player !== undefined}
		{@const { card, face } = chosen}
		{#if screen === 'card'}
			<div class="row">
				<button
					type="button"
					class="btn small"
					onclick={() => {
						stage = 'list';
					}}
				>
					Back to cards list
				</button>
			</div>
			<span class="show"><CardFront {...cardPropsOf(card, face).front} /></span>
			<h2 tabindex="-1" {@attach focusHeading}>{face.displayName}</h2>
			<p>Level {training?.level ?? 0}</p>
			<div class="ratings">
				{#each TRAINING_SESSIONS as session (session.id)}
					<p>
						{#each trainedRatings(card, session.id) as name, i (name)}
							{#if i > 0}<span aria-hidden="true"> · </span>{/if}
							<span>
								{ratingLabel(name)}
								{ratingValue(face.ratings, name) ?? ''}{#if training?.bonus[name]}
									<span class="bonus">{` +${String(training.bonus[name])}`}</span>{/if}
							</span>
						{/each}
					</p>
				{/each}
			</div>
			<div
				class="meter"
				role="progressbar"
				aria-label="Training bar"
				aria-valuemin="0"
				aria-valuemax="100"
				aria-valuenow={barPercent(training?.points ?? 0)}
			>
				<i style:width="{barPercent(training?.points ?? 0)}%"></i>
			</div>
			<p class="muted">{barPercent(training?.points ?? 0)}% to the next level</p>
			<h3>Sessions</h3>
			{#each sessions as session (session.id)}
				<button
					type="button"
					class="gamebtn"
					onclick={() => {
						begin(session);
					}}
				>
					<b>{session.name}</b><span>{session.blurb}</span>
				</button>
			{/each}
		{:else if screen === 'play' && entry !== undefined}
			{@const Session = entry.component}
			<div class="row">
				<button
					type="button"
					class="btn small"
					onclick={() => {
						stage = 'card';
					}}
				>
					Back to {lastName(face.displayName)}
				</button>
			</div>
			<h2 class="sr-only" tabindex="-1" {@attach focusHeading}>{entry.name}</h2>
			<Session onFinish={finish} />
		{:else if screen === 'done' && done !== undefined && entry !== undefined}
			{@const current = entry}
			<div class="empty">
				<h2 tabindex="-1" {@attach focusHeading}>{pointsHeading(done.points)}</h2>
				<p>{done.message}</p>
				<div class="meter" aria-hidden="true"><i style:width="{done.percent}%"></i></div>
				<p>{coinsText(done.coins)}</p>
				<div class="row center">
					<button
						type="button"
						class="btn primary"
						onclick={() => {
							begin(current);
						}}
					>
						Another go
					</button>
					<button
						type="button"
						class="btn"
						onclick={() => {
							stage = 'card';
						}}
					>
						Back to {lastName(face.displayName)}
					</button>
				</div>
			</div>
		{/if}
	{/if}
</main>

<style>
	.show {
		display: block;
		width: min(100%, 240px);
	}

	.bonus {
		color: var(--ctrl);
		font-weight: 700;
	}

	.gamebtn {
		display: grid;
		gap: 6px;
		width: 100%;
		max-width: 520px;
		margin-block-end: 10px;
		padding: 14px 16px;
		border: 2px solid var(--fg);
		border-radius: 14px;
		background: var(--surface);
		color: var(--fg);
		text-align: start;
		cursor: pointer;
	}

	.gamebtn b {
		font: 400 22px/1.1 var(--font-display);
	}

	.gamebtn span {
		color: var(--muted);
	}
</style>
