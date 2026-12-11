# Home-screen widget

The iOS widget is a read-only summary of one fridge: name, door colour, the
pinned or newest note, and up to two newer notes. Tapping opens that board.

## How it fits together

| Piece | Purpose |
|---|---|
| `src/widgets/BoardWidget.tsx` | SwiftUI layout registered with `createWidget('BoardWidget')`; runs in the widget extension, so it cannot use hooks, app state or network. |
| `app.json` → `expo-widgets` plugin | Generates the `ExpoWidgetsTarget` extension, shares the existing App Group, and declares the configurable `board` parameter. |
| `public.get_widget_boards()` | One RLS-scoped read of every live board plus its total live-post count and three newest (or pinned-first) posts. |
| `src/lib/widgetSync.ts` | Turns the RPC rows into the widget snapshot and refreshes the fridge picker options. Best-effort; failures keep the last snapshot. |
| `src/hooks/useWidgetSync.ts` | Debounced sync from the hub and board screen (plus focus and app foreground). |

The snapshot is shared by every widget instance, so it contains summaries for
all boards (up to 20). Each instance selects its board from
`environment.configuration.board`; `auto` follows the last-opened fridge.
Changing the widget's fridge long-presses the widget and opens the picker.

## What it shows

- Pinned post first, otherwise the newest post.
- Up to three posts per board (pinned + two newest).
- **Notes:** the sticky-note text.
- **Lists:** the list title, up to four entries with checked/unchecked boxes,
  and a `+N more` line.
- **Dates:** a calendar chip with the event day/month plus the title and time,
  formatted in the board's timezone.
- **Photos:** the photo itself (copied into the shared widget container) with
  its caption. Only the hero note per board gets a shared photo file; compact
  secondary photo cards show a photo label.
- Empty fridges and unavailable/removed boards get a short empty state.

The widget uses the plain board colour rather than a pack door finish; pack
door art is a later visual pass.

## Build and setup

Widgets are native code and do not work in Expo Go:

```bash
npx expo run:ios          # local development build
npx eas-cli build --profile development
```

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

Sign-out and account deletion push an empty snapshot so the widget cannot
keep showing the previous account's notes.

## Android

Not enabled yet. The widget config sets no `android` entry, so the plugin
leaves Android alone. Adding it later needs a Compose layout in
`src/widgets/BoardWidget.android.tsx` (Android has no configurable widget
parameters, so it would use `auto` only) and `enableAndroid: true` in the
plugin options.
