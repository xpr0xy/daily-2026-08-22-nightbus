# NIGHTBUS

a deterministic chord-route sequencer for UKG, dub techno, and jungle producers. choose the chord's occupied seats, punch a sixteen-window rhythm, set per-hit octave movement, shape articulation and upholstery, audition the persistent loop, then export the exact stereo 48 kHz PCM WAV for Ableton.

## control contract

- **material:** chord root and six-seat voicing, sixteen hit levels, sixteen octave offsets, swing, gate, shade, burn, motion, space
- **performance:** run/stop with phase-preserving live edits
- **transport/UI:** session-global BPM, internal sequencer scroller, mobile inspector disclosure
- **state:** three musical-job recipes, exact local recipe copy/paste, route reset

The authored boundary is one nocturnal minor chord engine with short, bruised upholstery and restrained spatial motion. The user owns harmony, voicing, rhythm, accent, register movement, articulation, brightness, damage, width, and echo. Reachable jobs: late UKG offbeat stabs, dub-techno pulses, and jungle chord chops.

```bash
npm install
npm test
npm run build
python3 -m http.server 4222 --directory docs
npm run qa
npm run validate:wav -- qa/nightbus-export.wav
```
