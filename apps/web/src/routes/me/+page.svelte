<svelte:head>
	<title>Me · Ball Mastery</title>
</svelte:head>

<main>
	<div class="mebox">
		<h1>Me</h1>
		<svg
			class="silhouette"
			viewBox="0 0 120 200"
			role="img"
			aria-label="A player in your kit colours"
		>
			<circle cx="60" cy="26" r="17" fill="var(--fg)" opacity=".85" />
			<path
				d="M32 54h56l12 40-14 6-6-18v30H40V82l-6 18-14-6z"
				fill="var(--accent)"
				stroke="var(--fg)"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<path
				d="M40 112h40l3 38H62l-2-14-2 14H37z"
				fill="var(--booking)"
				stroke="var(--fg)"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<path d="M38 150h14v34H38zM68 150h14v34H68z" fill="var(--fg)" opacity=".85" />
			<path d="M34 184h20v8H34zM66 184h20v8H66z" fill="var(--fg)" />
		</svg>
		<p><b>Your player is coming soon</b></p>
		<h2 class="label">Trophy cabinet</h2>
		<div class="cabinet" role="img" aria-label="An empty trophy cabinet with three shelves">
			<div class="shelf"></div>
			<div class="shelf"></div>
			<div class="shelf"></div>
		</div>
	</div>
</main>

<style>
	.mebox {
		display: grid;
		justify-items: center;
		gap: 12px;
		text-align: center;
	}

	.silhouette {
		width: min(180px, 50vw);
		height: auto;
	}

	/* The drawing shows this as a small muted label, not a display heading; it stays an h2 for heading order. */
	.label {
		margin: 0;
		color: var(--muted);
		font: 800 15px/1.2 var(--font-data);
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}

	.cabinet {
		display: grid;
		width: min(360px, 100%);
		border: 3px solid var(--fg);
		border-radius: 12px;
		background: var(--surface);
	}

	.shelf {
		height: 64px;
		border-bottom: 6px solid var(--line);
	}

	.shelf:last-child {
		border-bottom: 0;
	}
</style>
