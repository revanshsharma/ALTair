# Third-party code and licences

## Runtime dependencies

| Package | Version | Licence | Why it is here |
| --- | --- | --- | --- |
| react, react-dom | 19.x | MIT | User interface |
| framer-motion | 15.x | MIT | Motion and transitions |
| motion | 12.x | MIT | Animation used by the React Bits DecryptedText effect |
| gsap | 3.x | GSAP "Standard 'no charge' license" (https://gsap.com/standard-license) | Animation used by the React Bits TextType effect. Free to use in this project, not sold or redistributed on its own. |
| @fontsource/cinzel | 5.x | SIL Open Font License 1.1 | Display font for titles |
| @fontsource/share-tech-mono | 5.x | SIL Open Font License 1.1 | Monospace HUD text |
| @mediapipe/tasks-vision | 1.5.0 | Apache License 2.0 | Hand tracking for the gesture menu. Its WebAssembly runtime and hand model are loaded at run time from jsDelivr and Google's storage by default. The addresses can be changed with `VITE_MEDIAPIPE_WASM_URL` and `VITE_HAND_MODEL_URL` (see `src/config.ts`). |

## Build and test tools

React, Vite, TypeScript, Tailwind CSS (`@tailwindcss/vite`), `vite-plugin-singlefile`, `@vitejs/plugin-react`, Vitest, jsdom, Testing Library, ESLint with `typescript-eslint`, `eslint-plugin-react-hooks` and `eslint-plugin-react-refresh`, and `globals`. All are MIT licensed, or dual licensed with MIT as an option. They are not shipped in the browser bundle except through the runtime code above. The exact versions are in `package-lock.json`.

## React Bits (reactbits.dev), free components

Copied into `src/components/reactbits/` from the free TypeScript and Tailwind registry entries at reactbits.dev. Source: github.com/DavidHDev/react-bits.

| File | React Bits component | Source |
| --- | --- | --- |
| `FaultyTerminal.tsx` | Faulty Terminal (boot sequence background) | src/content/Backgrounds/FaultyTerminal |
| `LetterGlitch.tsx` | Letter Glitch (ambient background) | src/content/Backgrounds/LetterGlitch |
| `DecryptedText.tsx` | Decrypted Text (hub title, lock screen tagline) | src/content/TextAnimations/DecryptedText |
| `TextType.tsx` | Text Type (typed assistant replies) | src/content/TextAnimations/TextType |
| `ClickSpark.tsx` | Click Spark (sparks on click, mouse only) | src/content/Animations/ClickSpark |

Each copied file has a header with the copyright and licence notice. Changes made after copying are limited to the header, the removed `'use client'` directive, and the components being used with the props shown in the screens.

Licence, checked against the licence file in the React Bits repository (github.com/DavidHDev/react-bits/blob/main/LICENSE.md): "MIT + Commons Clause License Condition v1.0", copyright (c) 2026 David Haz. Key terms:

- You may use the Software "as part of an application, website, or product".
- You may use the Software, including for any commercial purpose, "so long as you do not sell, sublicense, or redistribute the components themselves-whether alone, in a bundle, or as a ported version."
- Exported code may be used "in any personal or commercial application, website, or product, including paid ones. You may not sell or redistribute the exports on their own."

What this means here: the components run inside this app, which is allowed. Do not sell or redistribute the components on their own, or as a package.

Not used: the Pro components, the Crystalized Ball component (it needs the `ogl` package, and the own orb with a microphone level is used instead), and the Target Cursor component (it would hide the native pointer; the existing reticle is kept).

If you later copy another React Bits component into this project:

1. Copy the free version only, not a Pro one.
2. Keep the copyright and licence notice with the copied file.
3. Add the component to the table above with its source link.
4. Do not publish the component on its own or in a package that is sold or redistributed as components.

## Fonts and icons

The favicon in `index.html` is a hand-drawn inline SVG, not a third-party icon.

## Revansh console upgrade (v2)

Everything added in this upgrade is own code written for this project: the command console and its parser (`src/lib/console.ts`, `src/lib/consoleCommands.ts`), the matrix rain canvas (`src/components/MatrixRain.tsx`), the cursor reticle, the boot sequence, the typewriter, the telemetry ticker, the shortcuts overlay, and the activity counters (`src/lib/activity.ts`). The interface sound cues in `src/lib/sound.ts` were already in the project and are unchanged in this upgrade. The scanline, flicker and glitch effects are plain CSS in `src/index.css`.

No React Bits code, no React Bits Pro code and no code copied from other projects is in this upgrade. No new packages were added. Fonts are unchanged (Cinzel and Share Tech Mono, SIL Open Font License 1.1). Any icons or artwork are inline SVG or CSS drawn for this project.

## Visual effects upgrade (v3)

Added in this upgrade: the React Bits components listed above, the motion and gsap packages listed in the runtime table, and these own files: `src/lib/fx.ts` (background choice, WebGL check, microphone level maths, landmark mapping), `src/lib/useMicLevel.ts` (microphone level for the voice orb, analysis only, nothing recorded), `src/components/AmbientBackdrop.tsx`, `src/components/AmbientGlitch.tsx` and `src/components/EffectBoundary.tsx`. The own `DecryptText` and `Typewriter` components were removed because the React Bits components replace them. The Cinzel and Share Tech Mono fonts are unchanged.

## Hub and cursor

The command centre hub and the custom cursor are our own code. They add no new third-party dependencies.

## React Bits visual layer (v5), free components

Seven more free React Bits components are copied into `src/components/reactbits/`. Each file has a header naming its source and licence. Local changes are listed below. Pro components are not used.

| Component | File | Source (github.com/DavidHDev/react-bits) | Licence | Dependency | Used for |
| --- | --- | --- | --- | --- | --- |
| Orbit Images | `reactbits/OrbitImages.tsx` | `src/content/Animations/OrbitImages` | MIT + Commons Clause | none (React and DOM) | Decorative orbit of module glyphs over the hub core |
| Signal Orb | `reactbits/SignalOrb.tsx` | `src/content/Animations/SignalOrb` | MIT + Commons Clause | none (WebGL2 shader) | Voice orb and hub core |
| Blob Cursor | `reactbits/BlobCursor.tsx` | `src/content/Animations/BlobCursor` | MIT + Commons Clause | `three` and `@types/three` (added to package.json) | Chrome Blob cursor, desktop fine pointer only |
| Splash Cursor | `reactbits/SplashCursor.tsx` | `src/content/Animations/SplashCursor` | MIT + Commons Clause | none (WebGL2) | Ink Splash cursor, desktop fine pointer only |
| Radar | `reactbits/Radar.tsx` | `src/content/Animations/Radar` | MIT + Commons Clause | none (WebGL2) | Radar HUD panel on the hub |
| Grid Scan | `reactbits/GridScan.tsx` | `src/content/Backgrounds/GridScan` | MIT + Commons Clause | none (WebGL2) | Background theme |
| Neon Glyphs | `reactbits/NeonGlyphs.tsx` | `src/content/Backgrounds/NeonGlyphs` | MIT + Commons Clause | none (WebGL2) | Background theme |

Registry entries used: `<Name>-TS-TW` from reactbits.dev. Dome Gallery was not added: it needs `@use-gesture/react` and is built for photo galleries, so it was skipped.

Local changes: the components are imported with `React.lazy` so each WebGL component loads only when its setting is chosen. Each is wrapped in an error boundary that falls back to the existing reticle, code rain or plain CSS orb. The Signal Orb colours are set to the hub's green and the voice screen's brass. Orbit Images is used as a decorative layer only; the module buttons remain the controls.

Licence key terms (see the React Bits section above for the full quotes): the components may be used "as part of an application, website, or product", and "You may use this Software, including for any commercial purpose, so long as you do not sell, sublicense, or redistribute the components themselves-whether alone, in a bundle, or as a ported version." The licence is provided "AS IS".

New own files for this upgrade: `src/lib/visuals.ts` (cursor and background choice rules, orb state), `src/lib/useMedia.ts` (media query and tab visibility hooks), `src/components/CursorHost.tsx`, `src/components/BackgroundHost.tsx`, `src/components/hub/HubRadar.tsx`, and `tests/visuals.test.ts`.
