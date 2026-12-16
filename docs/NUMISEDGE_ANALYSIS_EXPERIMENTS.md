# NumisEdge 0.5 — Analysis image experiments

Live web visual acceptance is the primary measure; local compilation/CI is a code regression check, not evidence of a good cutout.

## Observed deployed 0.4 results

The actual published `numispath.com/studio` page was used with its normal file chooser, browser decoder, workers, and result PNG display. Using the two private original photos at 640 maximum processing side:
- Sixpence: all three returned masks. 06 and 07 visibly preserved the rim better than 08, which had slight edge clipping.
- 1813 token: 08 removed most of the large attached surface patch (PNG 1043×1043, core time 286.8ms in one run). Top rim and a small right-hand fringe were still imperfect. 06 and 07 visibly retained a large grey patch and were marked unreliable.
- Lowering the outside-in differential from 18 to 15, increasing adjacent scan support to 9 and gap repair to 6, retained substantial right-side background.
- Differential 20, support 7, gap repair 2 removed more background but visibly clipped the upper rim. Either-polarity with default settings retained the contact shadow and extra surface.
- Built-in 10-cent photograph (150×150) showed the cleaner rim with 06 versus 08. No verified real-photo ground truth was supplied.

These results motivate changing analysis contrast rather than endlessly tuning the same differential. No private input or image output is committed.

## New controls

Both 08 Outside-In and 07 Adaptive Threshold expose:
- Grayscale (existing default), individual RGB channels, HSV saturation map, chroma map, or HSV saturation gain ×2.5 followed by grayscale.
- Optional 2nd–98th percentile contrast stretch, posterization to a configurable 2–32 levels, or stretch then posterize.
- Optional inversion after the above stages. Inverting an 8-bit pixel value from v to 255-v reverses signed differences but does not change absolute differences. Negatives are a useful visualization and polarity experiment, not an automatic improvement.
- A direct **Compare grayscale vs analysis** button. Both runs use the exact same source, detector and other parameters; only analysis mode, tone and inversion differ. Results and diagnostic file paths are distinct. Expand Analysis image under the result to inspect the exact detection raster.

No production integration or paid API. The original RGB and original-resolution output renderer remain unchanged. Default grayscale and settings are retained. 0.5 has not yet been published or visually accepted; publish then compare real photos via the deployed site (including on mobile).
