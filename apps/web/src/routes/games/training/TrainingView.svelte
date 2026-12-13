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
	import TrainingResult from './TrainingResult.svelte';
	import { SESSION_ENTRIES, type SessionEntry } from './training-sessions.ts';
	import {
		barPercent,
		lastName,
		outcomeText,
		pointsHeading,
		ratingParts,
		trainedBy
	} from './training-words.ts';

	interface Props {
		readonly sessions?: readonly SessionEntry[];
	}
	const { sessions = SESSION_ENTRIES }: Props = $props();

	type Stage = 'loading' | 'failed' | 'list' | 'card' | 'play' | 'done';

	let stage = $state<Stage>('loading');
	let player = $state.raw<PlayerState>();
	let cardSet = $state.raw<CheckedCardSet>();
	let faces = $state.raw<ReadonlyMap<CardId, CardFace>>(new Map());
	let cardId = $state<CardId>();
	let entry = $state.raw<SessionEntry>();
	let store = $state.raw<PlayerStore>();
	let result = $state.raw<{ points: number; message: string; coins: number }>();
	let notice = $state('');
	let announcement = $state('');

	const favourites = $derived.by((): readonly { card: Card; face: CardFace }[] => {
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

	const percent = $derived(barPercent(training?.points ?? 0));

	let unsubscribe: (() => void) | undefined;
	let isMounted = true;
	onMount(() => {
		void open();
		return () => {
			isMounted = false;
			unsubscribe?.();
		};
	});

	function isTrainable(state: PlayerState, id: CardId): boolean {
		return state.favourites.includes(id) && (state.collection[id] ?? 0) > 0;
	}

	async function open(): Promise<void> {
		stage = 'loading';
		const session = await openCollection();
		// The view was left while the cards were loading, so there is nothing to listen for.
		if (!isMounted) return;
		player = session.state;
		if (!session.ok) {
			stage = 'failed';
			return;
		}
		({ store, cardSet, faces } = session);
		unsubscribe = session.store.subscribe((change) => {
			if (change.outcome === 'not-saving') return;
			player = change.state;
			// A card that stops being a favourite in another tab sends its screens back to the list.
			if (cardId !== undefined && !isTrainable(change.state, cardId)) {
				cardId = undefined;
				stage = 'list';
			}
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
		announcement = '';
		stage = 'play';
	}

	const toList = (): void => {
		stage = 'list';
	};
	// Leaving the result empties the live region, so the next result is announced again.
	const toCard = (): void => {
		announcement = '';
		stage = 'card';
	};

	function finish(points: number): void {
		if (stage !== 'play' || player === undefined || chosen === undefined || entry === undefined) {
			return;
		}
		const { card, face } = chosen;
		const trained = trainCard(player, { card, sessionId: entry.id, points });
		if (!trained.ok) {
			stage = 'card';
			return;
		}
		const { state, coins, levelUp, fullyTrained } = trained.value;
		// A refused save keeps the old state on screen, as the cards page does.
		notice = (store && saveNotice(store.save(state))) ?? '';
		if (notice !== '') {
			stage = 'card';
			return;
		}
		player = state;
		const message = outcomeText({
			name: face.displayName,
			levelUp,
			fullyTrained,
			ratings: trainedBy(card, entry.id),
			bonus: ratingBonus(state, card.id),
			percent: barPercent(state.training[card.id]?.points ?? 0)
		});
		result = { points, message, coins };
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
	{#if stage === 'loading'}
		<p>Getting your cards ready…</p>
	{:else if stage === 'failed'}
		<div>
			<h2 tabindex="-1" {@attach focusHeading}>The game can't start right now</h2>
			<p>We can't find the players. Check you are online, then try again.</p>
			<div class="row">
				<button type="button" class="btn primary" onclick={() => void open()}>Try again</button>
				<a class="btn" href={resolve('/games')}>Back to games</a>
			</div>
		</div>
	{:else if stage === 'list'}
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
		{#if stage === 'card'}
			<button type="button" class="btn small" onclick={toList}> Back to cards list </button>
			<span class="show" data-art><CardFront {...cardPropsOf(card, face).front} /></span>
			<h2 tabindex="-1" {@attach focusHeading}>{face.displayName}</h2>
			<p>Level {training?.level ?? 0}</p>
			{#each TRAINING_SESSIONS as session (session.id)}
				<p>
					{#each ratingParts(card, session, face.ratings, training?.bonus) as part, index (part.label)}
						{#if index > 0}
							·
						{/if}
						{#if part.bonus > 0}
							<span aria-hidden="true">
								{part.label}
								{part.value}
								<em class="gain">+{part.bonus}</em>
							</span>
							<span class="sr-only">
								{part.label}
								{part.value}, plus {part.bonus} from training
							</span>
						{:else}
							{part.label}
							{part.value}
						{/if}
					{/each}
				</p>
			{/each}
			<div
				class="meter"
				role="progressbar"
				aria-label="Training bar"
				aria-valuemin="0"
				aria-valuemax="100"
				aria-valuenow={percent}
			>
				<i style:width="{percent}%"></i>
			</div>
			<p class="muted">{percent}% to the next level</p>
			<h3>Sessions</h3>
			<div class="gamelist">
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
			</div>
		{:else if stage === 'play' && entry !== undefined}
			{@const Session = entry.component}
			<button type="button" class="btn small" onclick={toCard}>
				Back to {lastName(face.displayName)}
			</button>
			<h2 class="sr-only" tabindex="-1" {@attach focusHeading}>{entry.name}</h2>
			<Session onFinish={finish} />
		{:else if stage === 'done' && result !== undefined && entry !== undefined}
			{@const again = entry}
			<TrainingResult
				{...result}
				barPoints={training?.points ?? 0}
				backLabel="Back to {lastName(face.displayName)}"
				onAgain={() => {
					begin(again);
				}}
				onBack={toCard}
			/>
		{/if}
	{/if}
</main>

<style>
	.show {
		display: block;
		width: min(100%, 240px);
	}
</style>
