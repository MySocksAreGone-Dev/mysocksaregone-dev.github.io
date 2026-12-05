# Local games

Put each locally hosted HTML5 game in its own folder here:

```
games/
└── my-game/
    ├── index.html
    └── ...the game's other files
```

Then add an entry to `games.json` with `"source": "local"` and
`"gamePath": "/games/my-game/index.html"`. See the main README for the full steps.

Only folders used by **enabled** games are copied into the final website.
