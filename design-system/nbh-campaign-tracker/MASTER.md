## Design System: NoBrokerHood Campaign Tracker (Super Admin)

### Style
- **Name:** Minimalism & Swiss Style — NoBrokerHood Brand Edition
- **Mode Support:** Light Mode (Crisp White `#FFFFFF` & Warm Off-White `#FAFAFA` canvas, Charcoal `#18181B` ink, NoBrokerHood Red `#FD3752` primary)
- **Brand Identity:** Official NoBrokerHood logo (`NOBROKER` in white on `#FD3752` coral-red banner + `HOOD` in `#404245` charcoal)
- **Keywords:** High-contrast, utilitarian, clean 1px `#E4E4E7` borders, zero glassmorphism, zero neon gradients, instant visual hierarchy

### Colors
| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary (NBH Red) | `#FD3752` | `--color-primary` |
| Primary Hover | `#E12642` | `--color-primary-hover` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Primary Tint (Active Nav / Soft Badge) | `#FFF1F2` | `--color-primary-tint` |
| Background (Canvas) | `#F8FAFC` | `--color-background` |
| Surface / Card | `#FFFFFF` | `--color-card` |
| Foreground (Primary Text) | `#18181B` | `--color-foreground` |
| Muted Surface | `#F4F4F5` | `--color-muted` |
| Muted Text | `#52525B` | `--color-muted-foreground` |
| Border | `#E4E4E7` | `--color-border` |
| Charcoal (NBH Hood) | `#404245` | `--color-charcoal` |
| Destructive / Rejected | `#DC2626` | `--color-destructive` |
| Ring / Focus | `#FD3752` | `--color-ring` |

#### Semantic Verification Status Tokens
| Status | Text / Icon | Surface / Badge Bg | Border |
|--------|-------------|--------------------|--------|
| Approved / Verified | `#15803D` | `#DCFCE7` | `#BBF7D0` |
| Flagged / Pending Review | `#B45309` | `#FEF3C7` | `#FDE68A` |
| Rejected / Fraud Blocked | `#B91C1C` | `#FEE2E2` | `#FECACA` |
| Active / Live | `#FD3752` | `#FFF1F2` | `#FECDD3` |

### Typography
- **UI & Tables:** `Inter` (`400`, `500`, `600`, `700`)
- **Data / IDs / GPS / Counts / Timestamps:** `JetBrains Mono` (`400`, `500`) with `tabular-nums`

### Pre-Delivery Checklist
- [ ] Official NoBrokerHood logo in sidebar & login
- [ ] No emojis as icons (Lucide SVG icons only)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Every nav link, filter, modal, drawer, Approve/Reject, and export is functional
- [ ] Contrast >= 4.5:1 on all text & badges
- [ ] Responsive (`overflow-x-auto` on tables, mobile drawer for sidebar)
