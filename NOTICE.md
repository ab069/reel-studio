# Credits and source versions

The original studio code is [MIT licensed](LICENSE). See [character permissions](CHARACTERS.md) for the starter artwork.

* [LumReels](https://github.com/lumtekvn/lumreels/tree/90605cfae2350594a03ac7c4718415ef43115590), © 2026 Lumtek, is included under [MIT](vendor/lumreels/LICENSE). The entire v0.6.1 source tree lives in `vendor/lumreels` at Git tree `8208984d164412eeee68f80397c9759047f22aa9`. Its [third-party notices](vendor/lumreels/THIRD_PARTY_NOTICES.md) cover the bundled fonts, AskEditor and additional packages. Keep those files with the source.
* The Poppins Bold and Black files come from the Poppins Project Authors. See the [SIL Open Font License](fonts/OFL.txt).
* The local renderer installs [Canvas](https://github.com/Brooooooklyn/canvas) and platform builds of FFmpeg and FFprobe via npm. These retain their own licenses. No executable is checked into the studio. See [FFmpeg licensing](https://ffmpeg.org/legal.html) before redistributing binaries.
* Optional speech uses [Kokoro ONNX](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) and [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M). Model weights download separately on request. Review model and voice terms for your use.
* The [sound effects](production/assets/sfx/LICENSES.md) and starter score were synthesized for this workflow. Supply your own cleared recordings, music, footage and reference material.

* C++ 3D Styles by petergpt and contributors, revision 21d98c1. The recipe index, skill, example and source library are bundled under the [MIT license](vendor/cpp/LICENSE). The studio generates its own Orbit scene.
* Optional browser acceleration uses puppeteer-core under Apache-2.0 and a locally installed browser.
