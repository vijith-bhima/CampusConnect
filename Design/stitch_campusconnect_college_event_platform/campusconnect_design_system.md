---
name: "CampusConnect Design System"
description: "A minimalist, editorial SaaS design system for CampusConnect, pairing Charcoal Black (#18181B), Warm Off-White (#FAFAF9), and Pure White (#FFFFFF) surfaces with Vibrant Orange (#FF5C35) highlights and bold Manrope + Inter typography."
---

## Overview

CampusConnect is a digital platform for discovering, organizing, and managing college campus events. Inspired by Airbnb, Nothing, Luma, and modern editorial websites, the visual language pairs high-contrast Charcoal Black (`#18181B`) and Warm Off-White (`#FAFAF9`) with restrained Vibrant Orange (`#FF5C35`) highlights (~70% warm white, 20% charcoal, 10% orange).

Bold, oversized **Manrope** display typography, generous whitespace, `20px` rounded cards with thin `#E8E8E6` borders, and monochrome analytics with orange highlights give CampusConnect a design-led startup personality that feels youthful for students and crisp for organizers and administrators.

**Do's and Don'ts:**
- **Do** use Warm Off-White (`background`) for the page canvas and Pure White (`surface`) for cards and sidebars.
- **Do** use Charcoal Black (`primary`) for primary action buttons and active sidebar navigation pills.
- **Do** reserve Vibrant Orange (`secondary`) and Soft Orange (`secondary-container`) for key highlights, selected states, and focal CTAs.
- **Do** use `Manrope` for display headlines, page titles, and numerical KPIs, and `Inter` for body copy, tables, and form controls.
- **Don't** use purple, indigo, blue gradients, rainbow-colored statistic cards, heavy glassmorphism (`backdrop-blur`), or oversized shadows.
- **Don't** use arbitrary hex codes or generic Tailwind palette colors in screens.

## Colors

The palette is built on Warm Off-White (`#FAFAF9`) and Pure White (`#FFFFFF`) surfaces anchored by Charcoal Black (`#18181B`) and Vibrant Orange (`#FF5C35`). Semantic status colors are restrained and paired with soft containers.

```yaml
colors:
  primary: "#18181B"
  on-primary: "#FFFFFF"
  primary-hover: "#27272A"
  primary-container: "#F4F4F5"
  on-primary-container: "#18181B"
  secondary: "#FF5C35"
  on-secondary: "#171717"
  secondary-hover: "#E84E28"
  secondary-container: "#FFF0EB"
  on-secondary-container: "#9A2B11"
  background: "#FAFAF9"
  on-background: "#171717"
  surface: "#FFFFFF"
  on-surface: "#171717"
  surface-container-low: "#F5F5F4"
  surface-container: "#F0F0EE"
  surface-container-high: "#E8E8E6"
  on-surface-variant: "#636360"
  outline: "#E8E8E6"
  outline-variant: "#D4D4D0"
  success: "#16825D"
  on-success: "#FFFFFF"
  success-container: "#ECFDF5"
  on-success-container: "#065F46"
  warning: "#F59E0B"
  on-warning: "#171717"
  warning-container: "#FFFBEB"
  on-warning-container: "#92400E"
  error: "#DC2626"
  on-error: "#FFFFFF"
  error-container: "#FEF2F2"
  on-error-container: "#991B1B"
  info: "#27272A"
  info-container: "#F4F4F5"
  on-info-container: "#18181B"
```

## Typography

CampusConnect pairs **Manrope** for bold, oversized editorial headlines and large numerical statistics with **Inter** for clean body copy, navigation labels, and dense tables. Every heading level above `32px` includes a `-mobile` counterpart.

```yaml
typography:
  display-lg:
    fontFamily: "Manrope"
    fontSize: 44px
    fontWeight: 800
    lineHeight: 50px
    letterSpacing: -0.03em
  display-lg-mobile:
    fontFamily: "Manrope"
    fontSize: 30px
    fontWeight: 800
    lineHeight: 36px
    letterSpacing: -0.025em
  headline-lg:
    fontFamily: "Manrope"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: "Manrope"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: "Manrope"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.01em
  title-lg:
    fontFamily: "Manrope"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.005em
  title-md:
    fontFamily: "Manrope"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0em
  title-sm:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0em
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0em
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0em
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0em
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0em
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.02em
```

## Layout & Spacing

The application uses a persistent collapsible left sidebar (`256px` expanded, `76px` collapsed) and a `64px` sticky top navigation bar on desktop (`1280px`+), adapting to a slide-over drawer on tablet (`768px`) and a clean single-column layout with bottom navigation on mobile (`390px`). All spacing adheres strictly to an `8px` grid system with `4px` micro-steps.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is communicated through crisp contrast between Warm Off-White (`#FAFAF9`) and Pure White (`#FFFFFF`), paired with thin `1px` `outline` borders (`#E8E8E6`). Shadows are intentionally minimal (`0 1px 2px rgba(24, 24, 27, 0.03)`), lifting subtly on hover (`0 8px 24px -6px rgba(24, 24, 27, 0.06)`).

## Shapes

Cards and featured containers use `20px` rounding (`rounded-xl`), while interactive controls such as buttons, inputs, and dropdown items use `10px` to `12px` corners. Badges, avatars, and progress bars use full pill rounding.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are calibrated to `200ms` for interactive hover, focus, and state changes. Progress bars animate smoothly on load, and event card cover photographs scale subtly (`1.03`) on hover without layout shift.

```yaml
motion:
  state-change:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-in
```

## Voice & Content Strategy

CampusConnect speaks in a confident, editorial, yet approachable voice tailored to university students and campus organizers. Headings use tight tracking and sentence or title case as appropriate. Action buttons use clear verb-first labels (`Explore Events`, `Register Now`, `Publish Event`, `Export CSV`). Dates follow `MMM D, YYYY` (e.g., `Mar 14, 2026`), times use 12-hour format (`9:00 AM`), and counts use `tabular-nums` with zero-padded two-digit stats on dashboard highlights (`06`, `12`, `08`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
