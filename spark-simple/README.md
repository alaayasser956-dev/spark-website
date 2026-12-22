# Spark: simple shop

A static site with no build step. Serve the folder with any web server (`npx serve .`).

- `index.html`: all copy, in order.
- `css/style.css`: colours, fonts and spacing are tokens at the top.
- `js/shop.js`: `PRODUCTS` holds names and prices. `ORDERS` says where orders go: set `endpoint` (the order is sent as a JSON POST) or `whatsapp` (the order opens as a written message). While both are empty, checkout stays closed and points to Talabat Mart and Breadfast.
- `js/hero.js`: the fizz in the opening picture and its pause button. The bottles' arrival and the glint are CSS animations in `style.css`; all of it is off for visitors who ask for reduced motion.
- `img/hero/`: the opening picture, one layer per bottle, `-l` for landscape and `-p` for portrait.
- `img/`: `one` and `twelve` are rendered product stills; `court` and `peak` are brand photographs.
