# Spark: Follow the star

A static site with no build step. Serve the folder with any web server (`npx serve .`); it will not run from `file://`.

- `index.html`: all copy, in order. Each `data-show="in0,in1,out0,out1"` says when a line fades in and out, as a fraction of its scene.
- `css/style.css`: colours and fonts are tokens at the top.
- `js/main.js`: the scroll engine. `SETS` maps scroll position to film frames; `star` is where the star sits when it opens onto the next set.
- `js/worker.js`, `js/decode.js`: load and decode the film off the main thread so scrolling stays smooth.
- `js/shop.js`: products, prices, cart and checkout. Prices and the WhatsApp number that receives orders are in the first lines; while the number is empty, checkout stays closed.
- `film/`: rendered frames, one file per set, `_l` for landscape and `_p` for portrait.
- `still/`: high-resolution plates shown where the film rests, and the whole page when scripting is off.

The sets were modelled and ray-traced in Blender.
