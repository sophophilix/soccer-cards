<svelte:head>
	<title>Me · Ball Mastery</title>
</svelte:head>

<main class="mebox">
	<h1 class="sr-only">Me</h1>
	<h2>Me</h2>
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
	<h3>Trophy cabinet</h3>
	<div class="cabinet" role="img" aria-label="An empty trophy cabinet with three shelves">
		<div class="cshelf"></div>
		<div class="cshelf"></div>
		<div class="cshelf"></div>
	</div>
</main>

<style>
	.mebox {
		justify-items: center;
		text-align: center;
	}

	.silhouette {
		width: min(180px, 50vw);
		height: auto;
	}

	.cabinet {
		display: grid;
		width: min(360px, 100%);
		border: 3px solid var(--fg);
		border-radius: 12px;
		background: var(--surface);
	}

	.cshelf {
		height: 64px;
		border-bottom: 6px solid var(--line);
	}

	.cshelf:last-child {
		border-bottom: 0;
	}
</style>
