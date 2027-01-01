# Third-party notices

## nspam v2.4

Halo bundles the nspam v2.4 reply-spam model and calibration artifacts from
https://huggingface.co/barrydeen/nspam/tree/abd4b0311891d6c5f088c2b5b7e4b9dc1bbbe303/v2.4.

The model was trained from nspam corpus v2.4, published at
https://huggingface.co/datasets/barrydeen/nspam-corpus/tree/707e4c12bf2a46d0dda71eca59be59a4456d630d/v2.4.

The upstream model card declares the artifacts under the MIT License. The
upstream artifact does not publish a separate copyright notice.

## Unicode case-folding data

Halo's locale-independent case-folding table is derived from Unicode 16.0
`CaseFolding.txt`:
https://www.unicode.org/Public/16.0.0/ucd/CaseFolding.txt.

Copyright © 2024 Unicode, Inc. Unicode and the Unicode Logo are registered
trademarks of Unicode, Inc. in the United States and other countries. Terms of
use and license: https://www.unicode.org/terms_of_use.html.

## TinyASR

Halo's voice typing runs TinyASR in the browser. `public/voice` holds its
WebAssembly build, from
https://github.com/TelegramMessenger/TinyASR/tree/388ffb2eb7d3ba39d9c6b39272f2d6a47b1dc454,
and its English, Spanish, Italian and Portuguese model (split in two, otherwise
unchanged), from
https://huggingface.co/TelegramMessenger/TinyASR/tree/5a28c46e018f4bf51b8d77e3f8d0a632bfd948be.
Models for other languages are fetched from that same revision when they are used.

Licensed under the Apache License, Version 2.0:
https://www.apache.org/licenses/LICENSE-2.0.

## Silero VAD

`public/voice/silero-vad.onnx` is the Silero voice activity detector, from
https://github.com/snakers4/silero-vad.

MIT License

Copyright (c) 2020-present Silero Team

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.