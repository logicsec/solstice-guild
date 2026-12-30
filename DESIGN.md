# Solstice design guide

Use the character page and Guild Hall sidebar as the visual reference for future work. Reuse the tokens and component styles in `public/assets/theme.css`. Keep the existing content, interactions and responsive behavior when restyling a page.

## Identity

Use the single-line Solstice wordmark in the header, footer and sidebar. Keep the original light Montserrat lettering and spacing with a split O and a tapered rising diagonal. Use the shared 224 × 34 SVG in both themes. Keep the S favicon.

## Palette and surfaces

- Use the MacWall tokens from the shared theme. Dark mode uses #0c0d0f for the canvas, #141518 for panels, #ebe9e4 for text and #bebcb6 for captions. Light mode uses #f6f5f0, #fffefa, #191a1d and #55565a respectively.
- Use amber #ffb21e for primary actions with dark text. Use #995900 for accent text on light surfaces. Give tables a faint neutral border using --line. Keep the crosshair pattern in headers.
- Preserve item rarity, class, resource, status and reputation colors where they convey information. Pair color with text or a symbol.

## Hierarchy and layout

- Use Montserrat with a system fallback. Set page titles at 34–54px, weight 400 with tight tracking. Use 21px medium section headings and small uppercase JetBrains Mono captions. Use the amber square for section markers.
- Extend bands to the edges of the content area. Align header, equipment, stats and activity to one centered 1160px column. Start with 54px vertical section padding and 24px gutters, reducing gutters to 16px on narrow screens.
- Use tabular numbers, 15px labels and 17px bold values for stats. Keep item names and history at 12px bold with quieter secondary text. Use leaders for stat pairs and omit them alongside profession progress bars.
- Keep Character and Talents centered above the sheet. Center the idle model between mirrored gear columns with a broad fading glow. Place weapons below. Follow with the summary strip, class-specific details, centered resistances, Journey and Professions & reputation.

## Navigation and controls

- Keep the desktop sidebar 220px wide with quiet neutral dividers, 18px icons and 13px medium labels. Indent nested items. Use a subtle neutral hover surface and an amber icon for the current page. Omit left selection bars.
- Use the sidebar player selector as the reference for all single-choice dropdowns. Reuse the solstice-select layer in public/assets/theme.css. Keep native select semantics, with an inset chevron and a 9px radius. Wrap the select in a label for the 52px version with an inset 9px uppercase mono caption and 11px medium value. Use compact controls for filters and table cells with accessible labels.
- Match the open list to the control surface. Preserve visible selection, hover and keyboard focus. Retain native pickers where custom list rendering is unavailable.
- Check expanded menus, keyboard focus, long names and 44px touch targets. At 900px and below use the collapsible menu. Verify at 390px and desktop widths without horizontal overflow.
