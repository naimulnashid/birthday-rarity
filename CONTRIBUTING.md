# Contributing

Contributions, bug reports, and additional official daily birth datasets are welcome.

## Opening an issue

- For bugs, include the country tab, selected date (and birth year if set), browser, and what looked wrong.
- For new country datasets, link directly to the official national statistical office release (366-day daily granularity, open license).

## Submitting a pull request

1. Fork the repository and create a branch from `main`.
2. Keep the app dependency-free (plain HTML, CSS, and ES modules) and follow the Onyx token stylesheet (`onyx.css`) without adding raw color literals in component rules.
3. If you add or update raw source files under `data/`, update `scripts/build-data.mjs` and run:
   ```bash
   node scripts/build-data.mjs
   node --test "tests/*.test.mjs"
   ```
4. Verify your changes in both dark and light themes with zero console errors before opening a pull request.
