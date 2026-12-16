# 10 — Mobile and Low-Bandwidth Performance

## Context

Target users: University of The Gambia students — often low-end Android, prepaid data, unstable networks.

## Student app characteristics (static)

| Topic | Observation |
|---|---|
| Framework | Expo 57 / RN 0.86 |
| State | Zustand + AsyncStorage cache |
| Live updates | 6s full app-data refresh while voting open |
| Images | `expo-image` with disk cache; bundled avatar fallbacks |
| Offline | Offline banner + cached results path |
| Charts | Custom RN SVG/Reanimated — no Recharts on mobile |

## Findings

| ID | Priority | Finding |
|---|---|---|
| MB-001 | P2 | 6s polling of full app-data burns radio + battery; worse with `fresh=1` payloads |
| MB-002 | P2 | Results screen complexity (multiple chart modes) may stress JS thread on low-end devices |
| MB-003 | P3 | Font + image downloads on cold start not quantified |
| MB-004 | P3 | Web PWA path uses Workbox (`export:web`) — separate from native; not audited in depth |

## Lab measurements (throttled CPU/network, Lighthouse mobile)

**NOT MEASURED** — Expo runtime / device farm not exercised in Phase 1.

## Recommendations for later phases (not implemented)

- Adaptive polling (slow when totals unchanged / backgrounded).  
- Delta payloads (version + changed candidate votes only).  
- Ensure list virtualization on long candidate lists (verify FlashList/FlatList usage in Phase 2 code pass).
