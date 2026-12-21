# Wet enamel and brass

Watch the long scratch to the right of the centre. A strip of light crosses it, then the shutter opens. The highlight moves across the paint while the scratch and water beads turn with the blade.

![A close view of dark blue shutter blades and the open lamp with its brass rim and glowing lens](preview.webp)

Inspired by [@labaznov’s Warhammer Storm study](https://github.com/petergpt/cpp-3d-styles/pull/2). This standalone example uses a signal lamp to show how to keep wear attached to moving metal.

## Run it

From the repository root, compile with a C++20 compiler. The renderer runs on the CPU and writes raw PPM images. All geometry, light and surface detail come from code.

```sh
cd examples/wet-enamel
mkdir -p out
c++ -std=c++20 -O3 -pthread main.cpp -o out/lamp
./out/lamp 36 > out/blades.ppm
./out/lamp 143 > out/light.ppm
```

Pass a frame number from 0 to 143 or `all`. The optional width defaults to 1024 pixels. Use a multiple of 16 from 160 to 3840. To make the six-second silent film, use FFmpeg with libx264.

```sh
./out/lamp all 1280 | ffmpeg -f image2pipe -framerate 24 -i - -an \
  -c:v libx264 -pix_fmt yuv420p -crf 16 -preset fast -movflags +faststart out/lamp.mp4
```

## Reuse the finish

Copy [enamel.hpp](enamel.hpp). For each surface hit, undo the part’s movement and pass its local coordinates to `sample`. One unit spans 10 cm. Give each part a stable number so its scratches differ from its neighbours’.

```cpp
auto coat = enamel::sample({localX, localY}, partNumber);
```

Mix the paint with primer using `coat.primer`, then expose steel using `coat.metal`. Rotate the slope `{coat.dx, coat.dy}` back into the lighting frame before shading. The [blade](lamp.hpp) adds one distinctive cut. In [the renderer](main.cpp), `Frame::shutter` uses the slope, grain and bead coverage to light the finish.

## Check the motion

```sh
c++ -std=c++20 -O2 test.cpp -o out/check
./out/check
```

The [test](test.cpp) follows a scratch and a droplet across five blade positions, checks that the light path opens and compares the ten finishes. Sampling in world coordinates or using one part number for every blade fails the check.
