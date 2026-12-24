# Third-party code and licences

## Runtime dependencies

| Package | Version | Licence | Why it is here |
| --- | --- | --- | --- |
| react, react-dom | 19.x | MIT | User interface |
| framer-motion | 15.x | MIT | Motion and transitions |
| @fontsource/cinzel | 5.x | SIL Open Font License 1.1 | Display font for titles |
| @fontsource/share-tech-mono | 5.x | SIL Open Font License 1.1 | Monospace HUD text |
| @mediapipe/tasks-vision | 1.5.0 | Apache License 2.0 | Hand tracking for the gesture menu. Its WebAssembly runtime and hand model are loaded at run time from jsDelivr and Google's storage by default. The addresses can be changed with `VITE_MEDIAPIPE_WASM_URL` and `VITE_HAND_MODEL_URL` (see `src/config.ts`). |

## Build and test tools

React, Vite, TypeScript, Tailwind CSS (`@tailwindcss/vite`), `vite-plugin-singlefile`, `@vitejs/plugin-react`, Vitest, jsdom, Testing Library, ESLint with `typescript-eslint`, `eslint-plugin-react-hooks` and `eslint-plugin-react-refresh`, and `globals`. All are MIT licensed, or dual licensed with MIT as an option. They are not shipped in the browser bundle except through the runtime code above. The exact versions are in `package-lock.json`.

## React Bits (reactbits.dev)

The brief asked for resources from React Bits. Checked against the licence file in the React Bits repository (github.com/DavidHDev/react-bits):

- The free components are licensed under "MIT + Commons Clause License Condition v1.0", copyright David Haz.
- Using the components inside an application or product is allowed, including paid products.
- You may not sell, sublicense or redistribute the components themselves, alone, in a bundle, or as a ported version.
- Pro (paid) components are a separate licence and are not used here.

What this project does: the effects in `src/components/` (`DecryptText`, `SpotlightCard`, `AuroraBackdrop`, `ParticleField`, `Dock`, `Emblem`) were written for this project. They take the same ideas as the React Bits effects, but no React Bits source code is copied into this repository. So no React Bits attribution is needed for the code here.

If you later copy a React Bits component into this project:

1. Copy the free version only, not a Pro one.
2. Keep the copyright and licence notice with the copied file.
3. Add the component to this file with its source link.
4. Do not publish the component on its own or in a package that is sold or redistributed as components.

## Fonts and icons

The favicon in `index.html` is a hand-drawn inline SVG, not a third-party icon.

## Doom console upgrade (v2)

Everything added in this upgrade is own code written for this project: the command console and its parser (`src/lib/console.ts`, `src/lib/consoleCommands.ts`), the matrix rain canvas (`src/components/MatrixRain.tsx`), the cursor reticle, the boot sequence, the typewriter, the telemetry ticker, the shortcuts overlay, and the activity counters (`src/lib/activity.ts`). The interface sound cues in `src/lib/sound.ts` were already in the project and are unchanged in this upgrade. The scanline, flicker and glitch effects are plain CSS in `src/index.css`.

No React Bits code, no React Bits Pro code and no code copied from other projects is in this upgrade. No new packages were added. Fonts are unchanged (Cinzel and Share Tech Mono, SIL Open Font License 1.1). Any icons or artwork are inline SVG or CSS drawn for this project.
