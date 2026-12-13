<!-- The match stage: reveals a match that is already played, one moment at a time, then its result. -->
<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { STANDARD_PACK_COST_COINS, createRandom, takeKick } from '@soccer-cards/game';
	import type { CardId, CheckedCardSet, Corner, Random, ShootOut } from '@soccer-cards/game';
	import { resolve } from '$app/paths';
	import CardFront from '../../lib/cards/CardFront.svelte';
	import type { CardFace } from '../../lib/data/card-face-from-summary.ts';
	import { startPenalties } from '../../lib/match/play-match.ts';
	import type { FinishedMatch, PlayedMatch } from '../../lib/match/play-match.ts';
	import { randomSeed } from '../../lib/packs/pack-session.ts';
	import type { Sound } from '../../lib/sound/sound.svelte.ts';
	import { cardPropsOf } from '../packs/card-props.ts';
	import {
		commentaryScript,
		edgeBanner,
		kickLine,
		momentLine,
		shootOutScript
	} from './commentary.ts';
	import type { SaidLine, SpokenList } from './commentary.ts';
	import { DIVISION_NAMES, LINES, LINE_NAMES, TACTIC_WORDS } from './match-words.ts';
	import MomentScene from './MomentScene.svelte';
	import Penalties from './Penalties.svelte';
	import { shotOfKick, shotOfMoment } from './scene-shot.ts';
	import { BUZZ, buzz } from '../../lib/ui/haptics.ts';
	import { pop } from '../../lib/ui/motion.ts';

	interface Props {
		readonly match: PlayedMatch;
		readonly cardSet: CheckedCardSet;
		readonly faces: ReadonlyMap<CardId, CardFace>;
		readonly coins: number;
		readonly finished: FinishedMatch | undefined;
		readonly sound: Sound;
		/** The spoken commentary. Without it the match plays with no spoken or written lines. */
		readonly commentary?: SpokenList | undefined;
		readonly commentarySeed?: number;
		readonly onFullTime: (won: boolean) => void;
		readonly onAgain: () => void;
	}
	const {
		match,
		cardSet,
		faces,
		coins,
		finished,
		sound,
		commentary,
		commentarySeed = 0,
		onFullTime,
		onAgain
	}: Props = $props();

	// Long enough for the goal scene to play a shot and the scorer to celebrate.
	const MOMENT_MS = 2200;
	const REDUCED_MOTION_MOMENT_MS = 150;
	const WIN_BUZZ_DELAY_MS = 250;
	const moments = $derived(match.result.moments);
	const home = $derived(match.home);
	const away = $derived(match.away);
	const cardOf = $derived(new Map(cardSet.map((card) => [card.id, card])));
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const nameOf = (id: CardId): string => faces.get(id)?.displayName ?? id;

	let shown = $state(0);
	// Half time has its own step, so its lines are heard before the next moment cuts in.
	let isHalfTime = $state(false);
	let hasReported = false;
	// A replay of a save holds the match until it ends.
	let replaying = $state(false);
	const isOver = $derived(shown >= moments.length);
	const revealed = $derived(moments.slice(0, shown));
	const score = $derived({
		home: revealed.filter((each) => each.outcome === 'goal' && each.side === 'home').length,
		away: revealed.filter((each) => each.outcome === 'goal' && each.side === 'away').length
	});
	const clock = $derived(isOver ? 'FT' : `${String(revealed.at(-1)?.minute ?? 0)}'`);
	const isLevel = $derived(isOver && score.home === score.away);
	let penalties = $state<HTMLDivElement>();
	let resultHeading = $state<HTMLHeadingElement>();
	let shootOut = $state.raw<ShootOut>();
	let random: Random | undefined;
	const penaltyWinner = $derived(
		shootOut?.status.kind === 'over' ? shootOut.status.winner : undefined
	);
	// Every spoken line is chosen up front, so the same seed says the same match.
	const script = $derived(
		commentary === undefined
			? undefined
			: commentaryScript(commentary, moments, createRandom(commentarySeed))
	);
	// A kick's lines are chosen from the match's memory, kick by kick, so a later kick leaves them be.
	const kickSpeech = $derived(
		commentary === undefined || script === undefined || shootOut === undefined
			? []
			: shootOutScript(commentary, shootOut, script.memory, createRandom(commentarySeed + 1))
	);
	const lines = $derived(
		[
			...moments.flatMap((each, index) => {
				const halftime = script?.moments[index]?.halftime ?? [];
				const hasHalfTime =
					halftime.length > 0 && (index < shown || (index === shown && isHalfTime));
				return [
					...(hasHalfTime ? [{ text: 'Half time!', isGoal: false, said: halftime }] : []),
					...(index < shown
						? [{ ...momentLine(each, nameOf), said: script?.moments[index]?.lines ?? [] }]
						: [])
				];
			}),
			...(isOver && script !== undefined
				? [{ text: 'Full time!', isGoal: false, said: script.fulltime }]
				: []),
			...(shootOut?.kicks ?? []).map((kick, index) => ({
				...kickLine(kick),
				said: kickSpeech[index]?.lines ?? []
			}))
		]
			.map((line, id) => ({ id, ...line }))
			.toReversed()
	);
	const won = $derived(
		penaltyWinner === undefined ? score.home > score.away : penaltyWinner === 'player'
	);
	const onPenalties = $derived(
		shootOut === undefined || penaltyWinner === undefined
			? ''
			: ` (${String(shootOut.score.player)} – ${String(shootOut.score.opponent)} on penalties)`
	);
	const banner = $derived(edgeBanner(match.result.tacticalEdge, home.tactic, away.tactic));
	// The scene shows the newest shot: the last penalty kick, or else the last moment shown.
	const sceneShot = $derived.by(() => {
		const kicks = shootOut?.kicks ?? [];
		const lastKick = kicks.at(-1);
		if (lastKick !== undefined) return shotOfKick(lastKick, kicks.length - 1);
		const moment = revealed.at(-1);
		if (moment === undefined) return undefined;
		const card = cardOf.get(moment.shooter);
		const face = faces.get(moment.shooter);
		const scorer = card && face ? cardPropsOf(card, face).front : undefined;
		return shotOfMoment(moment, scorer);
	});
	const plan = (side: typeof home): string =>
		`${side.formation} · ${TACTIC_WORDS[side.tactic].name}`;

	$effect(() => {
		// Reading `shown` here sets the next moment's timer each time one is shown.
		// Reading `isHalfTime` too sets the timer again once half time has had its step.
		const hasHadHalfTime = isHalfTime;
		if (shown >= moments.length || replaying) return;
		const timer = setTimeout(
			() => {
				const speech = script?.moments[shown];
				if (!hasHadHalfTime && (speech?.halftime.length ?? 0) > 0) {
					isHalfTime = true;
					say(speech?.halftime);
				} else {
					shown += 1;
				}
			},
			reducedMotion ? REDUCED_MOTION_MOMENT_MS : MOMENT_MS
		);
		return () => {
			clearTimeout(timer);
		};
	});

	$effect(() => {
		if (isLevel && shootOut === undefined) {
			random = createRandom(randomSeed());
			shootOut = startPenalties(match);
			// Skip has just removed the focused button, so the first corner takes focus.
			void tick().then(() => {
				if (document.activeElement === document.body) {
					penalties?.querySelector('button')?.focus();
				}
			});
		}
	});

	$effect(() => {
		if (!isOver || (isLevel && penaltyWinner === undefined) || hasReported) return;
		hasReported = true;
		onFullTime(won);
	});

	// The last goal and full time land in the same tick, and `navigator.vibrate` replaces a buzz
	// that is still running. The win waits WIN_BUZZ_DELAY_MS, longer than the goal buzz, so both are felt.
	$effect(() => {
		if (!isOver || !won || (isLevel && penaltyWinner === undefined)) return;
		const timer = setTimeout(() => {
			buzz(BUZZ.win, sound);
		}, WIN_BUZZ_DELAY_MS);
		return () => {
			clearTimeout(timer);
		};
	});

	function say(spoken: readonly SaidLine[] | undefined, cutIn = false): void {
		const [lead, second] = spoken ?? [];
		if (lead !== undefined) sound.say(lead.id, second?.id, { cutIn });
	}

	// The whistle and the tune start at kick-off, then the commentators. Leaving the screen stops both.
	$effect(() => {
		// The sound module reads the Music and Sounds switches. This must not re-run when they flip.
		untrack(() => {
			sound.play('whistle');
			sound.startMusic();
			say(script?.kickoff);
		});
		return () => {
			sound.stopMusic();
			sound.hush();
		};
	});

	// Each moment is spoken when it is shown. A jump by Skip speaks none of the ones it passes.
	let spokenMoments = 0;
	let hasSkipped = false;
	$effect(() => {
		const count = shown;
		untrack(() => {
			if (!hasSkipped && count === spokenMoments + 1) {
				const speech = script?.moments[count - 1];
				const moment = moments[count - 1];
				const isGoal = moment?.outcome === 'goal';
				say(speech?.lines, isGoal);
				if (isGoal && moment.side === 'home') buzz(BUZZ.goal, sound);
			}
			spokenMoments = count;
		});
	});

	// Each kick is spoken when it is taken, after the kick sound its panel plays.
	let spokenKicks = 0;
	$effect(() => {
		const count = shootOut?.kicks.length ?? 0;
		untrack(() => {
			if (count === spokenKicks + 1) {
				const kick = shootOut?.kicks[count - 1];
				say(kickSpeech[count - 1]?.lines, kick?.outcome === 'goal');
				if (kick?.outcome === 'goal' && kick.kicker === 'player') buzz(BUZZ.goal, sound);
			}
			spokenKicks = count;
		});
	});

	// Full time, reached by the clock or by Skip, whistles once.
	let hasWhistled = false;
	$effect(() => {
		if (!isOver || hasWhistled) return;
		hasWhistled = true;
		untrack(() => {
			sound.stopMusic();
			sound.play('whistle');
			say(script?.fulltime);
		});
	});

	// The Skip button and the corner buttons go away or stop working, so focus moves on.
	$effect(() => {
		if (finished === undefined) return;
		void tick().then(() => resultHeading?.focus());
	});

	function holdForReplay(isReplaying: boolean): void {
		replaying = isReplaying;
	}

	function pickCorner(corner: Corner): void {
		if (shootOut === undefined || random === undefined) return;
		const next = takeKick(shootOut, corner, random);
		if (next.ok) shootOut = next.value;
	}
</script>

{#snippet team(side: typeof home)}
	<div class="lines">
		{#each LINES as line (line)}
			<div class="line">
				<b>{LINE_NAMES[line]}</b>
				<div class="grid">
					{#each side.lineUp.lines[line] as id (id)}
						{@const card = cardOf.get(id)}
						{@const face = faces.get(id)}
						{#if card !== undefined && face !== undefined}
							<div class={['slot', 'still', side.lineUp.outOfPosition.includes(id) && 'oop']}>
								<CardFront {...cardPropsOf(card, face).front} />
							</div>
						{/if}
					{/each}
				</div>
			</div>
		{/each}
	</div>
{/snippet}

<div class="board" role="group" aria-label="Score and clock">
	<div class={['side', score.home > score.away && 'lead']}>
		<span class="who">You</span><span class="pts" data-testid="score-you">{score.home}</span>
	</div>
	<span class="vs" data-testid="clock">{clock}</span>
	<div class={['side', score.away > score.home && 'lead']}>
		<span class="who">AI</span><span class="pts" data-testid="score-ai">{score.away}</span>
	</div>
</div>
<div class="row center">
	<span class="chip">You: {plan(home)}</span>
	<span class="chip">AI: {plan(away)}</span>
</div>
{#if banner !== undefined}<p class="banner">{banner}</p>{/if}
<MomentScene shot={sceneShot} onReplay={holdForReplay} />
{#if isLevel && penaltyWinner === undefined}
	<div class="result" role="status">
		<h2>Full time</h2>
		<p>It is level, so it goes to penalties!</p>
	</div>
{/if}
{#if shootOut !== undefined}<div bind:this={penalties}>
		<Penalties {shootOut} {sound} onPick={pickCorner} />
	</div>{/if}
{#if finished !== undefined}
	<div class="result" role="status" {@attach pop}>
		<h2 tabindex="-1" bind:this={resultHeading}>{won ? 'You win!' : 'The AI wins'}</h2>
		<p>
			{score.home} – {score.away}{onPenalties}.
			{#if won}
				You earned {finished.coinsWon} coins.{finished.wentUp
					? ` You go up to ${DIVISION_NAMES[finished.state.division]}!`
					: ''}
			{:else}
				Try another formation or tactic, or find stronger cards.
			{/if}
		</p>
		<div class="row center">
			<button type="button" class="btn primary" onclick={onAgain}>Play again</button>
			{#if coins >= STANDARD_PACK_COST_COINS}
				<a class="btn" href={resolve('/packs')}>Open a pack</a>
			{/if}
		</div>
	</div>
{/if}
{#if !isOver}
	<div class="row center">
		<button
			type="button"
			class="btn small"
			onclick={() => {
				hasSkipped = true;
				sound.hush();
				shown = moments.length;
			}}
		>
			Skip to full time
		</button>
	</div>
{/if}
{#snippet said(spoken: readonly SaidLine[])}
	{#each spoken as line, index (`${String(index)}-${line.id}`)}
		<span class="said">{line.label} {line.text}</span>
	{/each}
{/snippet}
<ol class="log" aria-live="polite" aria-label="Commentary">
	{#each lines as line (line.id)}
		<li class:goal={line.isGoal}>
			{line.text}
			{@render said(line.said)}
		</li>
	{/each}
	<li>Kick-off! {@render said(script?.kickoff ?? [])}</li>
</ol>
<div class="teams">
	<div class="teambox">
		<h3>Your team</h3>
		{@render team(home)}
	</div>
	<div class="teambox">
		<h3>AI team</h3>
		{@render team(away)}
	</div>
</div>

<style>
	/* A card in a line-up during the match is only shown, not tapped. */
	.still {
		cursor: default;
	}
</style>
