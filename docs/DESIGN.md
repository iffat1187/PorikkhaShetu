# Design

The main user may never see the screen, and another may see it only at high zoom. So the order of the words, the labels and the keyboard path come first, and looks come second. The requirements are in [SRS M12](SRS.md#m12-accessibility).

## Principles

1. **Say it in words.** "At risk: standby not approved" is the message. Colour and shape only repeat it.
2. **One next step.** Each paper shows what to do now, and who must do it, before any details.
3. **Plain sentences.** Short words, no codes, no jargon. The same thing has the same name everywhere.
4. **Native controls.** Real buttons, links, date and time fields and lists, so assistive technology already understands them.
5. **Nothing by surprise.** No pop-ups, time limits, automatic refreshes or moving content.

## Colours

Navy text on white, a teal for actions, and a marigold focus ring that is hard to miss. Contrast was calculated with the WCAG formula. Text needs at least 4.5 to 1.

| Use | Colour | On | Contrast |
|---|---|---|---|
| Text | `#12263A` | `#FFFFFF` | 15.3 to 1 |
| Quiet text | `#4A5D70` | `#FFFFFF` | 6.7 to 1 |
| Buttons and links | `#0B5C6B` | `#FFFFFF` | 7.6 to 1 |
| Focused item | `#12263A` | `#FFC83D` | 9.9 to 1 |
| Field borders (needs 3 to 1) | `#6B7F93` | `#FFFFFF` | 4.1 to 1 |
| Error text | `#9B1C1C` | `#FFFFFF` | 8.1 to 1 |

| Status | Text | Background | Shape | Contrast |
|---|---|---|---|---|
| Ready | `#1B5E3A` | `#E4F4EA` | Tick | 6.8 to 1 |
| At risk | `#7A4100` | `#FFF1D6` | Triangle | 7.2 to 1 |
| No scribe | `#9B1C1C` | `#FDE8E8` | Cross | 6.9 to 1 |

The shapes are hidden from screen readers, because the words already say it.

## Type and spacing

- **Font:** Hind Siliguri, which covers Bangla and English in one family. It is served from our own site.
- **Size:** body text is 18 px with a line height of 1.6. Nothing is smaller than 16 px.
- **Line length:** no more than about 70 characters.
- **Touch size:** buttons and fields are at least 44 px high.
- **Look:** a dark header with the bridge logo, and white `.panel` cards on the pale grey page. Reuse `Card`, `Facts`, `DateTile`, `Avatar`, `PageHeader` and `StatusPill` from `src/components`.
- **Icons:** only from `src/components/icon.tsx`. They repeat the words beside them and are hidden from screen readers. `.button-danger` is only for the last step of deleting, declining or withdrawing.
- **Layout:** one column on phones. Tables become stacked cards on narrow screens, so nobody scrolls sideways.

## Building blocks

| Part | Rules |
|---|---|
| Page heading | One per page, matching the browser tab title |
| Status label | Word first, then the next step and who must take it |
| Form field | Visible label, hint below it, error tied to the field. Never a placeholder instead of a label. |
| Error summary | At the top of the form, receives focus, links to each field |
| Notice | Announced politely after a successful action |
| Destructive action | Asks for confirmation on its own page or section, and says what will be lost |

## Keyboard and screen reader

- "Skip to content" is the first stop on every page.
- The tab order follows the reading order.
- Lists of papers use headings, so a screen reader user can jump from paper to paper.
- Dates are read in full, such as "Friday 15 January 2027, 10:00 am".

## Wording

| Write | Avoid |
|---|---|
| Start time differs. Please check it and answer again. | Error: field mismatch |
| Your main scribe cannot come. Choose your standby. | Nomination withdrawn |
| We could not find that page. | 404 |
| Simulated SMS | SMS sent |

## Before a page is finished

- [ ] Works with the keyboard alone, and the focus is always visible
- [ ] Works at 360 px wide and at 200% zoom
- [ ] Makes sense in black and white
- [ ] Automated accessibility scan shows no serious faults
- [ ] Read through once with a screen reader
