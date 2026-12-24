import LetterGlitch from './reactbits/LetterGlitch'

// Ambient background: a slow field of code glyphs in the Revansh palette. Pauses on a hidden
// tab and is off when reduced motion or low effects is on (see AmbientBackdrop).
export function AmbientGlitch() {
  return (
    <LetterGlitch
      glitchColors={['#1f5d4a', '#3fae8a', '#7cffb2']}
      baseColor="#0b1613"
      backgroundColor="#05080a"
      fontSize={14}
      spacing={16}
      density={0.5}
      smooth
      interactive={false}
      intro={false}
      centerFade={0.35}
      edgeFade={0.2}
      style={{ width: '100%', height: '100%' }}
    />
  )
}
