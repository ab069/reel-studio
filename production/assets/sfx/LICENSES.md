# SFX licences

All files here are synthesised locally with ffmpeg (lavfi `sine` / `aevalsrc` / `anoisesrc` generators), so they are original works with no third-party content: no attribution or licence obligations. Peak-normalised to -3 dBFS, 48 kHz stereo.

| File | What it is | How it was made |
|---|---|---|
| alarm.wav | 1.6 s pulsing 880 Hz alarm (4 pulses) | `sine=f=880` gated 0.2 s on / 0.2 s off |
| beep.wav | two short 1200 Hz heartbeat beeps | `sine=f=1200` gated 0.09 s on per 0.45 s |
| powerdown.wav | low thud + falling 220→80 Hz tone | brown noise lowpass 300 Hz + `aevalsrc` chirp |
| knock.wav | three door knocks | brown-noise bursts, band 80–400 Hz |
| whoosh.wav | 0.35 s soft air whoosh | pink noise band 600–5000 Hz with fade in/out |
