# pi-provider-cursor

This package has moved. Cursor is now Grok Build, and the provider lives on as [pi-provider-grok-build](https://github.com/bittopaz/pi-provider-grok-build).

**This repository will not be updated anymore.** Uninstall this package and install the new one.

```sh
pi remove git:github.com/bittopaz/pi-provider-cursor
pi install git:github.com/bittopaz/pi-provider-grok-build
```

If you installed from a local checkout instead, remove that path and install the new checkout the same way.

The new package is a breaking change. Switching renames four things you may have configured.

| Before | After |
| --- | --- |
| Provider id `cursor` | Provider id `grok-build` |
| Model ids `cursor/<model>` | Model ids `grok-build/<model>` |
| `CURSOR_API_KEY` | `GROK_BUILD_API_KEY` |
| `~/.pi/agent/cursor-sdk-model-list.json` | `~/.pi/agent/grok-build-model-list.json` |

Run `/login` in Pi and choose Grok Build, or export `GROK_BUILD_API_KEY`. A key stored under the old name does not authenticate. See the [new README](https://github.com/bittopaz/pi-provider-grok-build#readme) for the full configuration reference.

This package was a renamed fork of [pi-cursor-sdk](https://github.com/fitchmultz/pi-cursor-sdk).
