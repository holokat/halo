# Halo web

## Quiet settings

Use the shared layout, section, row and switch components in `src/components/Settings/index.tsx`. They keep the navigation, spacing and reading order consistent across settings. The switch in `src/components/ui/switch.tsx` uses a 40 × 24 px track and a 20 px thumb. Keep the label associated with the switch and preserve keyboard controls, focus and right-to-left behavior.

Use sentence case and one action per row. Add brief supporting text when the scope or the effect of turning a setting off would otherwise be unclear. In Privacy & safety, **Hide likely spam** controls automatic checks. Manual marks remain in effect.

Use the existing theme variables in `src/styles/quiet.css`. Set labels in the interface typeface and section headings in the reading typeface. Keep the user's typeface and size preferences. Use `--ink` for primary text, `--soft` for secondary text, `--bg` for the surface and `--pencil` for emphasis. Keep sections flush and separate them with space. Use the shared `--measure` for the column width. Keep the existing flat treatment with no added shadows or effects.
