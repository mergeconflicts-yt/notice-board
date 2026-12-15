# Home-screen widget

The iOS widget is a read-only summary of one fridge: name, door colour, the
pinned or newest note, and up to two newer notes. Tapping opens that board.

## How it fits together

| Piece | Purpose |
|---|---|
| `src/widgets/BoardWidget.tsx` | SwiftUI layout registered with `createWidget('BoardWidget')`; runs in the widget extension, so it cannot use hooks, app state or network. |
| `app.json` → `expo-widgets` plugin | Generates the `ExpoWidgetsTarget` extension, shares the existing App Group, and declares the configurable `board` parameter. |
| `public.get_widget_boards()` | One RLS-scoped read starting from the caller's `board_members` rows, with every live board's total live-post count and up to four urgency-ranked notes. |
| `src/lib/widgetSync.ts` | Turns the RPC rows into the widget snapshot and refreshes the fridge picker options. Best-effort; failures keep the last snapshot. |
| `src/hooks/useWidgetSync.ts` | Debounced sync from the hub and board screen (plus focus and app foreground). |

The snapshot is shared by every widget instance, so it contains summaries for
all boards (up to 20). Each instance selects its board from
`environment.configuration.board`; `auto` follows the last-opened fridge.
Changing the widget's fridge long-presses the widget and opens the picker.

## What it shows

The widget is designed to show one thing: the most urgent post.

- **Hero:** the nearest upcoming date, otherwise a pinned post, otherwise
  the newest post. The door colour is the background; the small paper-coloured
  chip is the note's paper colour.
- **Small:** chip, date, big title, time/remaining count, board name.
- **Medium:** the hero on the left, then an **After that** column with the
  next three posts (`Trash out · Tonight`, `Groceries · 2 left`, `Grandma · Sat`).
- **Large:** the hero at the top, then the first list after it in detail
  (checkboxes, checked items struck through), and a footer with the board name
  and “Updated N min ago”.
- **Notes:** the sticky-note text.
- **Lists:** title plus remaining count, with checked/unchecked rows.
- **Dates:** formatted in the board's timezone (`Today`, `Tomorrow`, weekday).
- **Photos:** the photo is shown when it is the hero (small/medium) or the
  large detail, copied into the shared widget container.
- Empty fridges and unavailable/removed boards get a short empty state.

The widget uses the plain board colour rather than a pack door finish; pack
door art is a later visual pass.

## Build and setup

Widgets are native code and do not work in Expo Go:

```bash
npx expo run:ios          # local development build
npx expo run:ios --device # physical iPhone (no expo-dev-client installed)
npx eas-cli build --profile development
```

`ERROR [Error: Cannot find native module 'ExpoWidgets']` means the running app
binary predates the widget extension, not that the JS is wrong. `expo-widgets`
is a native module, so reloading JS or clearing the Metro cache cannot add it:
rebuild with `npx expo run:ios` (or install a new development build). This is
also what you get in Expo Go, which has no widget module at all.

The plugin reuses `group.com.fridgeboard.app.sharing` (already used by the
share extension), so no second App Group is needed. On EAS, the generated
`ios.extra.eas.build.experimental.ios.appExtensions` entry registers
`com.fridgeboard.app.ExpoWidgetsTarget`; the App Group must be enabled for
that identifier in the Apple Developer portal.

Apply the backend change before shipping:

```bash
npx supabase db push      # adds public.get_widget_boards()
```

## Updating

The app pushes a new snapshot when:

- the hub or a board is focused;
- board items settle after a change (1.2s debounce);
- the app returns to the foreground.

The snapshot also schedules timeline entries at each board's local midnight
(up to 31 days ahead) so Today/Tomorrow/weekday labels roll over overnight
without reopening the app. Prepared widget photos are reused across syncs;
temporary resized files are deleted immediately after copy.

Sign-out and account deletion push an empty snapshot so the widget cannot
keep showing the previous account's notes.

## Android

Not enabled yet. The widget config sets no `android` entry, so the plugin
leaves Android alone. Adding it later needs a Compose layout in
`src/widgets/BoardWidget.android.tsx` (Android has no configurable widget
parameters, so it would use `auto` only) and `enableAndroid: true` in the
plugin options.
